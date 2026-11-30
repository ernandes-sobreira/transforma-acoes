export const bimesters = ['Jan–Fev','Mar–Abr','Mai–Jun','Jul–Ago','Set–Out','Nov–Dez'];

export function validatePlanItem(item, project) {
  if (!project || item?.projectId !== project.id) throw Error('Projeto do planejamento inválido.');
  if (!Number.isInteger(item.year) || item.year < 2000 || item.year > 2100) throw Error('Informe um ano entre 2000 e 2100.');
  if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 500) throw Error('Informe a ação proposta (até 500 caracteres).');
  if (typeof item.component !== 'string' || item.component.length > 240) throw Error('Meta ou componente inválido.');
  if (item.estimate !== null && (!Number.isSafeInteger(item.estimate) || item.estimate < 0 || item.estimate > 1e12)) throw Error('Estimativa inválida.');
  if (item.rubricId !== null && !project.rubrics.some(r => r.id === item.rubricId)) throw Error('Use uma rubrica do projeto selecionado.');
  if (!Array.isArray(item.periods) || item.periods.length > bimesters.length || new Set(item.periods).size !== item.periods.length ||
      item.periods.some(i => !Number.isInteger(i) || i < 0 || i >= bimesters.length)) throw Error('Cronograma inválido.');
  return item;
}
export const planRows = (items, projectId, year) => (items || []).filter(a => a.projectId === projectId && a.year === year);
export function planTotals(rows) {
  return rows.reduce((t, r) => ({
    estimated: t.estimated + (r.estimate ?? 0),
    withoutEstimate: t.withoutEstimate + Number(r.estimate === null)
  }), {estimated:0, withoutEstimate:0});
}
export function planCsv(project, year, rows, formatMoney) {
  const safe = value => {
    const s = String(value ?? '');
    return '"' + (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(s) ? "'" + s : s).replaceAll('"','""') + '"';
  };
  const values = [
    ['Projeto', 'Fonte', 'Ano', 'ID', 'Ação proposta','Estimativa (R$)','Rubrica / elemento de despesa','Meta / componente',...bimesters],
    ...rows.map((r,i)=>[project.name,project.source,year,i+1,r.title,r.estimate===null?'':formatMoney(r.estimate),
      project.rubrics.find(x=>x.id===r.rubricId)?.name || '',r.component,...bimesters.map((_,j)=>r.periods.includes(j)?'X':'')])
  ];
  return '\uFEFF' + values.map(row=>row.map(safe).join(';')).join('\r\n');
}
