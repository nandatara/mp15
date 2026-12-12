// Keyboard layout: [id, main label, f label, g label, h label], row by row.
// ENTER spans rows 3–4. To give a key a new function, add a label here and an entry in ops.js.
export const KEYS = [
  ['sqrt', '√x', 'A', 'x²', '∛x'], ['exp', 'eˣ', 'B', 'LN', '2ˣ'], ['tenx', '10ˣ', 'C', 'LOG', 'LOG₂'],
  ['yx', 'yˣ', 'D', '%', 'ˣ√y'], ['inv', '1/x', 'E', 'Δ%', 'MOD'], ['chs', 'CHS', 'MATRIX', 'ABS', 'SGN'],
  ['7', '7', 'FIX', 'DEG', 'PREC'], ['8', '8', 'SCI', 'RAD', 'COPY'], ['9', '9', 'ENG', 'GRD', 'AUTO C'], ['div', '÷', 'SOLVE', 'x≤y', 'GCD'],

  ['sst', 'SST', 'LBL', 'BST', ''], ['gto', 'GTO', 'HYP', 'HYP⁻¹', ''], ['sin', 'SIN', 'DIM', 'SIN⁻¹', 'Γ'],
  ['cos', 'COS', '(i)', 'COS⁻¹', 'lnΓ'], ['tan', 'TAN', 'I', 'TAN⁻¹', 'erf'], ['eex', 'EEX', 'RESULT', 'π', 'e'],
  ['4', '4', 'x⇄', 'SF', ''], ['5', '5', 'DSE', 'CF', ''], ['6', '6', 'ISG', 'F?', ''], ['mul', '×', '∫ᵧˣ', 'x=0', 'LCM'],

  ['rs', 'R/S', 'PSE', 'P/R', ''], ['gsb', 'GSB', 'Σ', 'RTN', ''], ['rdn', 'R↓', 'PRGM', 'R↑', ''],
  ['xy', 'x⇄y', 'REG', 'RND', ''], ['bsp', '←', 'PREFIX', 'CLx', ''], ['enter', 'ENTER', 'RAN#', 'LSTx', ''],
  ['1', '1', '→R', '→P', ''], ['2', '2', '→H.MS', '→H', ''], ['3', '3', '→RAD', '→DEG', ''], ['sub', '−', 'Re⇄Im', 'TEST', ''],

  ['f', 'f', '', '', ''], ['g', 'g', '', '', ''], ['h', 'h', '', '', ''],
  ['sto', 'STO', 'FRAC', 'INT', ''], ['rcl', 'RCL', 'USER', 'MEM', ''],
  ['0', '0', 'x!', 'x̄', ''], ['dot', '·', 'ŷ,r', 's', ''], ['sig', 'Σ+', 'L.R.', 'Σ−', ''], ['add', '+', 'Py,x', 'Cy,x', 'HYPOT'],
];

/** Labels by key id: KM[id].main / .f / .g / .h */
export const KM = Object.fromEntries(KEYS.map(([id, main, f, g, h]) => [id, { main, f, g, h }]));
