/** Why an account, without words: the page of the broken phone, on another phone. */
export function TwoPhones() {
  return (
    <svg className="two-phones" aria-hidden="true" viewBox="0 0 300 150">
      <path d="M190 46C172 18 128 18 110 46" fill="none" stroke="#7089a3" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
      <path d="M103 36l5 13 13-5" fill="none" stroke="#7089a3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="rotate(9 234 84)">
        <Phone x={196} faded />
        <path d="M232 14l-9 25 16 13-20 23 13 17-9 26" fill="none" stroke="#10263f" strokeWidth="2" strokeLinejoin="round" />
        <path d="M239 52l26-10M219 75l-19-7M232 92l30 13" stroke="#10263f" strokeWidth="1.500" />
      </g>
      <Phone x={30} />
      <g transform="translate(88 104)">
        <rect x="-14" y="-14" width="28" height="28" className="awning-yellow" />
        <rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" className="awning-yellow" />
        <path d="M-7 0l5 5L7-5" fill="none" stroke="#0a2a56" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

const ROWS = [62, 78, 94, 110];

function Phone({ x, faded = false }: { x: number; faded?: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect y="10" width="76" height="130" rx="10" fill="#0a2a56" />
      <rect x="5" y="17" width="66" height="114" rx="4" fill="#fff" />
      <path d="M5 21a4 4 0 0 1 4-4h58a4 4 0 0 1 4 4v17H5z" className="awning-blue" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${5 + i * 11} 38h11v3a5.500 5.500 0 0 1-11 0z`} className={i % 2 ? 'awning-blue' : 'awning-yellow'} />
      ))}
      <path d="M28 47v84" stroke="#dc9a94" strokeWidth="1.500" />
      {ROWS.map((y, i) => (
        <g key={y}>
          <path d={`M5 ${y + 6}h66`} stroke="#c9daea" />
          <path d={`M${i % 2 ? 42 : 36} ${y - 1}h${i % 2 ? 24 : 30}`} stroke="#465a70" strokeWidth="3.500" strokeLinecap="round" />
          <path d={`M10 ${y - 1}h12`} stroke={i === 1 ? '#17633b' : '#a3231b'} strokeWidth="3.500" strokeLinecap="round" />
        </g>
      ))}
      {faded && <rect x="5" y="17" width="66" height="114" rx="4" fill="#edf3f8" opacity="0.55" />}
    </g>
  );
}
