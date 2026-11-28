// Reads the experiment results JSON on stdin and prints it as plain text.
// The results shape is not fully documented, so this walks whatever it receives.
// Use --raw to print the JSON as received.

let input = '';
process.stdin.on('data', (c) => (input += c)).on('end', () => {
  let data;
  try {
    data = JSON.parse(input);
  } catch {
    console.log('Flagsmith did not return JSON. It said:\n' + input);
    process.exit(1);
  }
  if (process.argv.includes('--raw')) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  const isScalar = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
  const label = (k) => k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
  const fmt = (v) => {
    if (v === undefined) return '-';
    if (v === null) return '-';
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 10000) / 10000);
    return String(v);
  };

  function table(rows, indent) {
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r).filter((k) => isScalar(r[k]))))];
    const cells = rows.map((r) => cols.map((c) => fmt(r[c])));
    const widths = cols.map((c, i) => Math.max(label(c).length, ...cells.map((row) => row[i].length)));
    const pad = ' '.repeat(indent);
    console.log(pad + cols.map((c, i) => label(c).padEnd(widths[i])).join('  '));
    console.log(pad + widths.map((w) => '-'.repeat(w)).join('  '));
    for (const row of cells) console.log(pad + row.map((c, i) => c.padEnd(widths[i])).join('  '));
  }

  function walk(value, indent) {
    const pad = ' '.repeat(indent);
    if (Array.isArray(value)) {
      if (value.every((v) => v && typeof v === 'object' && !Array.isArray(v))) {
        table(value, indent);
        value.forEach((row, i) => {
          for (const [k, v] of Object.entries(row)) {
            if (!isScalar(v)) {
              console.log(`${pad}${label(k)} (row ${i + 1}):`);
              walk(v, indent + 2);
            }
          }
        });
      } else {
        console.log(pad + value.map(fmt).join(', '));
      }
      return;
    }
    for (const [k, v] of Object.entries(value)) {
      if (isScalar(v)) console.log(`${pad}${label(k)}: ${fmt(v)}`);
      else {
        console.log(`${pad}${label(k)}:`);
        walk(v, indent + 2);
      }
    }
  }

  console.log('\nEXPERIMENT RESULTS\n');
  if (isScalar(data)) console.log(fmt(data));
  else walk(data, 0);

  console.log(`
How to read this (from the Flagsmith docs):
  - A variation shows "Collecting data" until it has 50 identities and 5 conversions.
  - Win probability above 95% is a win. Below 5% is a loss. In between is inconclusive.
  - If the 95% credible interval crosses zero, the result is inconclusive.
  - If a sample ratio mismatch warning appears, do not act on the results.
  - Traffic from simulate/ is SIMULATED. A winner there only reflects the odds we programmed.
Use --raw to see the full JSON.`);
});
