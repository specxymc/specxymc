export function Badge({ value }: { value: string }) {
  const color = /online|dev|java|info$|^open$/i.test(value)
    ? 'text-info'
    : /owner|pending|wait|urgent|warn|requested|high/i.test(value)
      ? 'text-gold'
      : /reject|offline|failed|critical|ban|denied|expired/i.test(value)
        ? 'text-danger'
        : /delivered|success|^active|approved|verified|published|enabled/i.test(value)
          ? 'text-good'
          : 'text-brand'
  return <span className={'badge ' + color}>{value}</span>
}
