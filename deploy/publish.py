"""Flex 受限发布入口。SSH 只接受本站协议，回退只在本机执行。"""
import fcntl
import hashlib
import io
import os
import re
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

SITE = Path("/www/wwwroot/todo-flex")
HOST = "flex.huberyyang.site"
ASSET = re.compile(r"assets/[\w.-]+-[\w-]{8,}\.(js|css|svg|png|json)", re.ASCII)
INITIAL = "775e2618f0afe8ff8d24b9ca1f4c3d467cd094a9"
INITIAL_TREE = "bacaf1e666ea50d6299fd091dde25ec15dcff5aecdf6dc3e4698cfd0f1c7040b"
MARKER = b'    <meta name="studio-deploy" content="v1" />\n'
STATUS = "studio-v1 flex status"
REQUEST = re.compile(r"studio-v1 flex (apply|verify) ([1-9][0-9]{0,19}) ([a-f0-9]{40}) ([a-f0-9]{40}) ([a-f0-9]{40})")
RECORD = re.compile(r"([1-9][0-9]{0,19}) (apply|verify|unchanged|failed) ([a-f0-9]{40}) ([a-f0-9]{40}) ([a-f0-9]{64})")


def fingerprint(files):
    h = hashlib.sha256()
    for name, content in sorted(files.items()):
        h.update(name.encode() + b"\0" + hashlib.sha256(content).digest())
    return h.hexdigest()


def validate(files):
    refs = re.findall(r'(?:src|href)="(/[^"]+)"', files.get("index.html", b"").decode())
    if not any(ref.endswith(".js") for ref in refs) or any(
        not ASSET.fullmatch(ref[1:]) or ref[1:] not in files for ref in refs
    ):
        raise ValueError("首页引用不完整")
    return files


def receive(stream):
    header = re.fullmatch(rb"([a-f0-9]{40}) ([a-f0-9]{64})\n", stream.readline(107))
    if not header:
        raise ValueError("提交号或摘要格式错误")
    data = stream.read(8 * 1024**2 + 1)
    if len(data) > 8 * 1024**2 or hashlib.sha256(data).hexdigest() != header[2].decode():
        raise ValueError("发布包格式或摘要错误")
    files = {}
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        if len(entries) > 512 or sum(item.file_size for item in entries) > 32 * 1024**2:
            raise ValueError("解压超限")
        for item in entries:
            name = item.filename
            if name == "assets/" and item.is_dir():
                continue
            if name != item.orig_filename or (name != "index.html" and not ASSET.fullmatch(name)):
                raise ValueError("只接受首页和指纹资源")
            if not item.file_size or name in files or stat.S_IFMT(item.external_attr >> 16) not in (0, stat.S_IFREG):
                raise ValueError("文件为空、重名或类型异常")
            files[name] = archive.read(item)
    return header[1].decode(), validate(files)


def read_release(root):
    if root.is_symlink() or (root / "assets").is_symlink() or not (root / "assets").is_dir():
        raise ValueError("版本目录异常")
    if {p.name for p in root.iterdir()} - {"index.html", "assets", "previous"}:
        raise ValueError("版本中有未知文件")
    files = {}
    for path in [root / "index.html", *(root / "assets").iterdir()]:
        name = path.relative_to(root).as_posix()
        if name != "index.html" and not ASSET.fullmatch(name):
            raise ValueError("非本站资源")
        s = path.lstat()
        if not stat.S_ISREG(s.st_mode) or s.st_nlink != 1 or not s.st_size:
            raise ValueError("资源类型或大小异常")
        files[name] = path.read_bytes()
    return validate(files)


def health(path):
    for file in [path / "index.html", *(path / "assets").iterdir()]:
        uri = "" if file.name == "index.html" else file.relative_to(path)
        data = subprocess.check_output([
            "curl", "-q", "-fsS", "--max-time", "5", "--noproxy", "*",
            "--resolve", f"{HOST}:443:127.0.0.1", f"https://{HOST}/{uri}",
        ])
        if data != file.read_bytes():
            raise RuntimeError("线上资源与发布包不一致")


def pointer(link, releases):
    if not os.path.lexists(link):
        return None
    if not link.is_symlink():
        raise ValueError("版本指针异常")
    target = link.resolve(strict=True)
    if target.parent != releases or not re.fullmatch("[0-9a-f]{40}", target.name) or not target.is_dir():
        raise ValueError("非本站版本")
    return target


def reserve(releases, files):
    disk = os.statvfs(releases)
    block = disk.f_frsize
    needed = sum((len(data) + block - 1) // block for data in files.values())
    if disk.f_bavail * block < (needed + 16) * block + (64 << 20) or disk.f_favail < len(files) + 128:
        raise ValueError("空间或文件节点不足，保留原版")


def claim(site, request, original, files):
    mode, run, base, parent, target = request.groups()
    path = site / "studio-run"
    prior = None
    if os.path.lexists(path):
        s = path.lstat()
        if not stat.S_ISREG(s.st_mode) or s.st_nlink != 1 or s.st_size > 192:
            raise ValueError("运行记录异常")
        prior = RECORD.fullmatch(path.read_text("ascii"))
        if not prior or int(prior[1]) >= int(run):
            raise ValueError("过期或重复的运行")
    tree = fingerprint(original)
    if base == INITIAL:
        if tree != INITIAL_TREE:
            raise ValueError("首发基线内容有变")
        # 第 34 次核验采用旧标识格式，首发须重新核对同版制品。
        if mode == "apply" and (not prior or int(prior[1]) <= 34 or
                                prior.groups()[1:] != ("verify", parent, base, tree)):
            raise ValueError("缺少同版回执")
    elif (not prior or prior[2] == "verify" or mode == "verify"
          or (prior[3] if prior[2] == "apply" else prior[4]) != base or prior[5] != tree):
        raise ValueError("现役与回执不一致，请核对回退或中断情况")
    if mode == "apply" and files == original:
        mode = "unchanged"
    write_record(site, run, mode, target, base, files)


def write_record(site, run, mode, target, base, files):
    path = site / "studio-run"
    # 只保留一条记录。切换失败也不能重放，实际成功还须核对站点指针和文件摘要。
    with tempfile.TemporaryDirectory(dir=site) as temp:
        slot = Path(temp) / "claim"
        with slot.open("xb") as out:
            out.write(f"{run} {mode} {target} {base} {fingerprint(files)}".encode("ascii"))
            out.flush()
            os.fsync(out.fileno())
        slot.replace(path)
        fd = os.open(site, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)


def switch(site, current, old, target, files, check):
    live = site / "current"
    with tempfile.TemporaryDirectory(dir=site) as tmp:
        stage, swap, restore = (Path(tmp) / name for name in ("stage", "swap", "restore"))
        if files is not None:
            (stage / "assets").mkdir(parents=True)
            for name, data in files.items():
                (stage / name).write_bytes(data)
        try:
            if files is not None:
                stage.rename(target)
            if current:
                restore.symlink_to(current)
                (target / "previous").symlink_to(current)
            swap.symlink_to(target)
            swap.replace(live)
            check(target)
        except BaseException:
            # 健康失败时先恢复原指针。恢复本身若失败，保留现场，下一次接收必须停下。
            if live.is_symlink() and live.resolve() == target:
                if current:
                    restore.replace(live)
                else:
                    live.unlink()
            (target / "previous").unlink(missing_ok=True)
            if files is not None and target.exists() and not stage.exists():
                shutil.rmtree(target)
            raise
        if current:
            (current / "previous").unlink(missing_ok=True)
        if old and old != target:
            shutil.rmtree(old)


def deploy(site, stream, rollback=None, check=health, *, command=None):
    request = REQUEST.fullmatch(command) if command else None
    if command is not None and (rollback or (command != STATUS and not request)):
        raise ValueError("不接受旧命令或其他站点请求")
    site = Path(site)
    if site.is_symlink():
        raise ValueError("站点根异常")
    site = site.resolve(strict=True)
    releases, live = site / "releases", site / "current"
    # 只有隔离测试可用内部函数初始化空站点，远端和本机回退都要求已有发布锁。
    init = command is None and not rollback
    if init:
        releases.mkdir(exist_ok=True)
    if releases.is_symlink() or not releases.is_dir():
        raise ValueError("版本根目录异常")
    lock_path = site / ".lock"
    flags = os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW | (os.O_CREAT if init else 0)
    with os.fdopen(os.open(lock_path, flags, 0o600), "rb") as lock:
        s = os.fstat(lock.fileno())
        if not stat.S_ISREG(s.st_mode) or s.st_nlink != 1 or not os.path.samestat(s, lock_path.lstat()):
            raise ValueError("发布锁异常")
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        current = pointer(live, releases)
        old = pointer(current / "previous", releases) if current else None
        if old and (old == current or os.path.lexists(old / "previous")):
            raise ValueError("回退指针异常")
        if rollback:
            if not old or current.name != rollback:
                raise ValueError("无上一版本或版本已变更")
            read_release(old)
            switch(site, current, old, old, None, check)
            return
        if command is not None:
            if not old or set(releases.iterdir()) != {current, old} or (
                {p.name for p in site.iterdir()} - {"current", "releases", ".lock", "studio-run"}
            ):
                raise ValueError("未完成的发布或缺少回退版本")
            if command == STATUS:
                return "CURRENT " + current.name
        sha, files = receive(stream)
        target = releases / sha
        if init and target == current:
            if files != read_release(current):
                raise ValueError("相同提交内容不同")
            check(current)
            return
        if os.path.lexists(target):
            raise ValueError("目标已存在")
        if request:
            mode, _, base, _, requested = request.groups()
            if base != current.name or sha != requested:
                raise ValueError("基线或制品版本有变")
            original = read_release(current)
            previous = read_release(old)
            if mode == "verify" and files != original:
                raise ValueError("核验制品不同于线上版本")
            if mode == "apply" and base == INITIAL:
                anchor = b'    <meta charset="UTF-8" />\n'
                entry = original["index.html"]
                if entry.count(anchor) != 1 or MARKER in entry or files != {
                    **original, "index.html": entry.replace(anchor, anchor + MARKER, 1)
                }:
                    raise ValueError("首次切换只允许新增标识")
            for version in (original, previous):
                if any(k != "index.html" and files[k] != version[k] for k in files.keys() & version.keys()):
                    raise ValueError("同名指纹资源内容改变")
            check(current)
            if mode == "apply" and files != original:
                reserve(releases, files)
            claim(site, request, original, files)
            if mode == "verify":
                return "VERIFIED " + base
            if files == original:
                return "UNCHANGED " + base
        try:
            switch(site, current, old, target, files, check)
        except BaseException:
            if request and live.resolve() == current:
                check(current)
                write_record(site, request[2], "failed", sha, base, original)
            raise
        return "DEPLOYED " + sha


def handle_interrupts():
    signals = (signal.SIGHUP, signal.SIGTERM, signal.SIGINT)

    def interrupt(number, frame):
        for sig in signals:
            signal.signal(sig, signal.SIG_IGN)
        raise InterruptedError("发布中断")

    for sig in signals:
        signal.signal(sig, interrupt)


if __name__ == "__main__":
    handle_interrupts()
    os.umask(0o022)
    if sys.argv[1:] == ["publish"]:
        cmd = os.environ.get("SSH_ORIGINAL_COMMAND", "")
        if cmd != STATUS and not REQUEST.fullmatch(cmd):
            sys.exit("legacy publish frozen")
        try:
            print(deploy(SITE, sys.stdin.buffer, command=cmd))
        except Exception:
            sys.exit("studio release held")
    elif len(sys.argv) == 3 and sys.argv[1] == "rollback" and re.fullmatch("[0-9a-f]{40}", sys.argv[2]):
        deploy(SITE, None, sys.argv[2])
        print("Flex 演示现役版本", (SITE / "current").resolve().name)
    else:
        sys.exit("仅接受自动发布或本机 rollback <当前完整提交号>")
