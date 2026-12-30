import { useRef, useState } from 'react';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import { FUNCTIONAL_PLAN, runFunctional } from '@/foundation/health/functionalRunner';
import { downloadReport } from '@/foundation/health/reportExport';

export default function FunctionalHealth({ language, disabled, setBusy }) {
  const [report,setReport] = useState(null);
  const [progress,setProgress] = useState(null);
  const active = useRef(false);
  const tr = language === 'tr';
  const start = async () => {
    if (active.current || disabled) return;
    active.current = true;
    setBusy(true);
    setReport(null);
    try {
      const result = await runFunctional((rows,id) => setProgress({rows,id}));
      setReport(result);
    } finally {
      active.current = false;
      setProgress(null);
      setBusy(false);
    }
  };
  return <section data-functional-health className="my-5 space-y-3 rounded-xl border border-shinka-line p-4">
    <h2 className="text-shinka-h2">{tr ? 'İşlevsel akışlar' : 'Functional flows'} · {progress?.id ?? report?.gate.status ?? 'NOT_RUN'}</h2>
    <p>{tr ? 'Standart Health bu testleri çalıştırmaz. Ayrı test hesabında gerçek kayıtlar oluşturulur. Yalnız bu koşunun doğrulanan verileri silinir.' :
      'Separate from standard Health. Writes real records on a dedicated account and removes only verified run data.'}</p>
    <p className="break-words text-sm">{tr ? 'Yayımlanmış Health Center’ı şu komutla açın' : 'Open published Health Center with'} <code>node scripts/runFunctionalHealth.mjs</code>.
      {tr ? ' İkinci pencerede test hesabına girin. Koşulları ve sağlık onamını yalnız kendiniz onaylayın.' :
        ' Sign in to the test account in the second window. Only you can accept Terms and consent.'}</p>
    <ShinkaButton disabled={disabled} data-functional-start onClick={start}>{tr ? 'İşlevsel testi ve temizliği başlat' : 'Run functional tests and cleanup'}</ShinkaButton>
    <details open={!!progress || !!report}>
      <summary className="cursor-pointer py-2">{tr ? 'Senaryolar ve sonuçlar' : 'Scenarios and results'}</summary>
      <ol className="space-y-2 text-sm">{(progress?.rows ?? report?.cases ?? FUNCTIONAL_PLAN).map(row =>
        <li className="break-words" key={row.id}>{row.id} · {row.title} · {row.status ?? 'NOT_RUN'} {row.evidence?.reason}</li>)}</ol>
    </details>
    {report && <div role="status" data-functional-result={report.gate.status}>
      <p>{tr ? 'Temizlik' : 'Cleanup'} · {report.cleanup}</p>
      <ShinkaButton variant="secondary" onClick={()=>downloadReport(report)}>{tr ? 'İşlevsel raporu indir' : 'Download functional report'}</ShinkaButton>
    </div>}
  </section>;
}
