import * as T from 'three'

export function football() {
  const ball = new T.Mesh(new T.SphereGeometry(0.227, 24, 16), new T.MeshStandardMaterial({ color: '#fff' }))
  const panel = new T.CircleGeometry(0.078, 5),
    ink = new T.MeshBasicMaterial({ color: '#10172e' })
  const points = new T.IcosahedronGeometry(1).getAttribute('position')
  const seen = new Set<string>()
  for (let i = 0; i < points.count; i++) {
    const n = new T.Vector3().fromBufferAttribute(points, i)
    const key = n.toArray().join()
    if (seen.has(key)) continue
    seen.add(key)
    const piece = new T.Mesh(panel, ink)
    piece.position.copy(n).multiplyScalar(0.224)
    piece.lookAt(n)
    ball.add(piece)
  }
  return ball
}
