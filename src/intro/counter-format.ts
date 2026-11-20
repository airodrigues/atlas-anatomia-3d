/**
 * Texto do contador da abertura: "há 13,5 bilhões de anos" … "há 300 mil anos" … "Hoje".
 * Bilhões com uma casa; milhões e milhares inteiros (acima de 100, arredondados para não tremer a cada quadro).
 */
export function formatYearsAgo(years: number): string {
  if (years < 1000) return 'Hoje';
  if (years < 1e6) {
    const k = years / 1e3;
    const shown = k >= 100 ? Math.round(k / 10) * 10 : Math.round(k);
    if (shown < 1000) return `há ${shown} mil anos`;
    years = 1e6; // arredondou para "1000 mil": sobe de unidade
  }
  if (years < 1e9) {
    const m = years / 1e6;
    const shown = m >= 100 ? Math.round(m / 5) * 5 : Math.round(m);
    if (shown < 1000) return shown === 1 ? 'há 1 milhão de anos' : `há ${shown} milhões de anos`;
    years = 1e9;
  }
  const b = (years / 1e9).toFixed(1).replace('.', ',');
  return b === '1,0' ? 'há 1,0 bilhão de anos' : `há ${b} bilhões de anos`;
}
