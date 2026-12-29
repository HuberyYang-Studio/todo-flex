const hoveredId = ref<string | null>(null)

function setHovered(id: string | null): void {
  hoveredId.value = id
}

export function useOverlay() {
  return { hoveredId, setHovered }
}
