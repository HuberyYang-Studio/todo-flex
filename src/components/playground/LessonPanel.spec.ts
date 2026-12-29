import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import ThePlayground from './ThePlayground.vue'

it('首题只有一个属性，尚未收到实测不判成功', async () => {
  const app = mount(ThePlayground)
  expect(app.findAll('.entry')).toHaveLength(1)
  expect(app.get('.quest').text()).toContain('110px')
  await app.get('[aria-label="增大 flex-grow"]').trigger('click')
  expect(app.find('.answers').exists()).toBe(false)
  expect(app.get('.sum').text()).toContain('30px')
  await app.findAll('.tabs button')[1].trigger('click')
  expect(app.get('.key').text()).toBe('flex-shrink')
  await app.findAll('.tabs button')[0].trigger('click')
  expect(app.get('.stepper input').element).toHaveProperty('value', '2')
  app.unmount()
})
