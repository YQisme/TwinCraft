import { useTwinStore } from '@/stores/twin'
import { useSceneStore } from '@/stores/scene'

export function runScript(code: string) {
  const twin = useTwinStore()
  const scene = useSceneStore()
  const Global: Record<string, number | string | boolean> = { ...twin.globalMap }
  const api = {
    setColor(nodeId: string, color: string) {
      scene.updateMaterial(nodeId, { color })
    },
    setVisible(nodeId: string, visible: boolean) {
      scene.setVisible(nodeId, visible)
    },
    getNode(name: string) {
      return Object.values(scene.nodes).find((n) => n.name === name) ?? null
    },
  }
  const alarm = (message: string, level: 'info' | 'warning' | 'danger' = 'warning') => {
    twin.pushAlarm(message, level)
  }
  try {
    const fn = new Function('Global', 'scene', 'alarm', code)
    fn(Global, api, alarm)
  } catch (err) {
    twin.pushAlarm(`脚本错误：${err instanceof Error ? err.message : String(err)}`, 'danger')
  }
}
