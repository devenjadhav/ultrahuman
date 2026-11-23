export function Highlight({ value, query }: { value: string; query: string }) {
  const at = value.toLowerCase().indexOf(query.trim().toLowerCase())
  if (at < 0) return <>{value}</>
  const end = at + query.trim().length
  return (
    <>
      {value.slice(0, at)}
      <span className="ContactSelectorItem-highlighted">
        {value.slice(at, end)}
      </span>
      {value.slice(end)}
    </>
  )
}
