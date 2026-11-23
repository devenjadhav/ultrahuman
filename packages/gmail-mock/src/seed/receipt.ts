// Minimal one-page PDF with byte offsets for readers that require an xref table.
export function receipt(order: number) {
  const stream =
    'BT /F1 14 Tf 60 730 Td (Receipt ' +
    order +
    ' - Design subscription: USD 24.00) Tj ET'
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>',
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
    '<</Length ' + stream.length + '>>\nstream\n' + stream + '\nendstream',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = ['0000000000 65535 f ']
  for (const [i, obj] of objects.entries()) {
    offsets.push(String(pdf.length).padStart(10, '0') + ' 00000 n ')
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  }
  const xref = pdf.length
  pdf +=
    'xref\n0 6\n' +
    offsets.join('\n') +
    '\ntrailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' +
    xref +
    '\n%%EOF\n'
  return Buffer.from(pdf).toString('base64')
}
