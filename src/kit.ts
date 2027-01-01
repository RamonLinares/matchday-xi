// The same player keeps their look from kickoff through to the podium.
export function kit(n: number) {
  const skin = ['#d58c60', '#94523a', '#f7be8e', '#b76a45', '#eaa075', '#ffcc9b'][(n * 5 + 2) % 6]
  const hair = ['#292037', '#963e21', '#572e26', '#e7a334', '#332036'][n % 5]
  const boot = ['#dcff48', '#25335c', '#ff693d', '#eff8ff'][n % 4]
  const style = [2, 0, 3, 1, 2, 1, 0, 3, 2, 1, 3][n % 11]
  return { skin, hair, boot, style }
}
