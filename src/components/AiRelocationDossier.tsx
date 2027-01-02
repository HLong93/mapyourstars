import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Compass,
  Copy,
  Lock,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  buildDeterministicDossier,
  normalizeAiLocale,
  type AiDossierLocale,
  type AiRelocationDossier,
  type DossierFocus,
  type SanitizedAiDossierInput,
} from '../lib/aiDossier';
import { useModalDialog } from '../lib/useModalDialog';
import '../styles/monograph.css';

interface DossierUiCopy {
  focusOptions: readonly { id: DossierFocus; label: string }[];
  lensGroupAria: string;
  zeroPiiBadge: string;
  composeIdle: string;
  composeLoading: string;
  composeRefresh: string;
  copySummary: string;
  copiedSummary: string;
  rateLimited: string;
  unavailableFallback: string;
  liveReady: string;
  localReady: string;
  networkError: string;
  copiedNote: (cityName: string) => string;
  copyUnavailable: string;
  copyFailed: string;
  horizonLeadMeta: (rank: number) => string;
  horizonRunnerMeta: (rank: number) => string;
  resonanceLabel: string;
  careerHeading: string;
  loveHeading: string;
  wealthHeading: string;
  shadowLabel: string;
  ritualLabel: string;
  runnerLockNote: string;
  runnerAria: string;
  warningsAria: string;
  boundaryPrefix: string;
  extraWarnings: (count: number) => string;
  exactKm: string;
  timingAria: string;
  timingHeading: string;
  lockedQuartersLabel: string;
  fullEditionPill: string;
  privacySummary: string;
  privacyNote: string;
  bridgeKicker: string;
  bridgeTitle: string;
  bridgeGapCities: string;
  bridgeGapStability: string;
  bridgeGapTiming: string;
  bridgeSampleLink: string;
  bridgeDeliveryNote: string;
  bridgePriceLive: string;
  bridgePriceNeutral: string;
  bridgePrivacyNote: string;
  defaultSecondaryLive: string;
  defaultSecondaryNeutral: string;
  defaultFreeExit: string;
  stabilityFallback: string;
  stabilityLine: (sensitive: number, high: number, spread: number) => string;
  summaryHeader: (city: string, country: string) => string;
  summaryScore: (score: number, line: string) => string;
  summaryRitual: (ritual: string) => string;
  summaryDisclaimer: string;
  modalTitle: string;
  modalStamp: string;
  modalCloseAria: string;
  modalCloseLabel: string;
}

const DOSSIER_UI_COPY: Record<AiDossierLocale, DossierUiCopy> = {
  en: {
    focusOptions: [
      { id: 'Overall', label: 'Overall Relocation' },
      { id: 'Career', label: 'Career & Calling' },
      { id: 'Love', label: 'Love & Belonging' },
      { id: 'Wealth', label: 'Wealth & Rhythm' },
    ],
    lensGroupAria: 'Dossier reading lens',
    zeroPiiBadge: 'Zero-PII synthesis',
    composeIdle: 'Compose live AI reading',
    composeLoading: 'Composing narrative…',
    composeRefresh: 'Refresh AI narrative',
    copySummary: 'Copy #01 city summary',
    copiedSummary: 'Copied #01 summary',
    rateLimited: 'Brief rate limit reached. Your local editorial dossier remains ready below.',
    unavailableFallback:
      'Live editorial synthesis is temporarily unavailable. Showing your local Observatory Edition.',
    liveReady: 'Fresh editorial narrative synthesized without uploading personal birth details.',
    localReady:
      'Composed cleanly with the local Observatory Edition (zero personal birth details transmitted).',
    networkError:
      'Could not reach the synthesis endpoint right now. Your full local editorial dossier remains ready.',
    copiedNote: (city) => `Copied your ${city} (#01) plain-text summary.`,
    copyUnavailable: 'Clipboard access is unavailable in this browser.',
    copyFailed: 'Could not copy automatically. Select the #01 summary text directly.',
    horizonLeadMeta: (rank) => `Horizon 0${rank} · Full free preview`,
    horizonRunnerMeta: (rank) => `Horizon 0${rank}`,
    resonanceLabel: 'Resonance',
    careerHeading: 'Career & public calling',
    loveHeading: 'Love & belonging',
    wealthHeading: 'Wealth & daily rhythm',
    shadowLabel: 'Shadow pacing',
    ritualLabel: 'First-step scout ritual',
    runnerLockNote: 'Full Career, Love, Wealth & scout plan in 20-City Monograph',
    runnerAria: 'Contrast preview for runner-up cities',
    warningsAria: 'Warning line and pacing boundary',
    boundaryPrefix: 'Boundary rule:',
    extraWarnings: (count) =>
      `${count} additional high-friction ${count === 1 ? 'zone is' : 'zones are'} mapped in your full 20-City Monograph.`,
    exactKm: ' · 0 km (exact)',
    timingAria: 'Relocation timing preview',
    timingHeading: '12-month relocation timing preview',
    lockedQuartersLabel: 'Months 4–12 · Q2–Q4',
    fullEditionPill: 'Full edition',
    privacySummary: 'Inspect exact zero-PII telemetry sent for synthesis',
    privacyNote:
      'Your birth date, birth time, birthplace, coordinates, and personal name stay strictly in your browser and are never transmitted or stored. Only the anonymized city and line highlights below are used when you click “Compose live AI reading”:',
    bridgeKicker: 'Free 3D globe & 48 planetary lines · Optional one-time PDF edition',
    bridgeTitle: 'Beyond Your Top 3: Unlock Your Full 20-City Print-Ready PDF Monograph',
    bridgeGapCities: '17 more ranked cities (#04–#20):',
    bridgeGapStability: '±15-minute birth-time stability audit:',
    bridgeGapTiming: 'Full 12-Month Transit Calendar (Q1–Q4) & A4 Print-to-PDF Edition:',
    bridgeSampleLink: 'Inspect a full sample city chapter',
    bridgeDeliveryNote:
      'Once payment is confirmed, open your 20-city monograph right here and print to PDF.',
    bridgePriceLive:
      'One-time $19 USD before tax (Couples $29 / Circle $49; optional +$7 Birthday Edition unchecked by default). No subscription.',
    bridgePriceNeutral:
      'Optional one-time Personal digital edition — no subscription. View live edition pricing inside your personal atlas.',
    bridgePrivacyNote: 'Your birth date, time, and coordinates stay strictly in this browser.',
    defaultSecondaryLive: 'Review Personal Monograph — $19 once',
    defaultSecondaryNeutral: 'Compose My Own Personal Monograph',
    defaultFreeExit: 'Keep comparing cities on the free 3D globe',
    stabilityFallback:
      'Audit every shortlisted city under a ±15-minute birth-time shift before signing a lease.',
    stabilityLine: (sensitive, high, spread) =>
      `${sensitive} clock-sensitive destinations flagged alongside ${high} high-stability anchors (average spread ${spread} pts across 291 cities).`,
    summaryHeader: (city, country) => `MapYourStars Free Horizon #01 Summary — ${city}, ${country}`,
    summaryScore: (score, line) => `Score: ${score}/100 | ${line}`,
    summaryRitual: (ritual) => `First-step ritual: ${ritual}`,
    summaryDisclaimer:
      'Note: Symbolic cultural self-reflection and travel exploration only. Generated zero-PII at mapyourstars.com.',
    modalTitle: '3-City Personalized Relocation Dossier',
    modalStamp: 'Free Editorial Preview',
    modalCloseAria: 'Close relocation dossier preview',
    modalCloseLabel: 'Close',
  },
  es: {
    focusOptions: [
      { id: 'Overall', label: 'Panorama general' },
      { id: 'Career', label: 'Carrera y vocación' },
      { id: 'Love', label: 'Amor y vínculos' },
      { id: 'Wealth', label: 'Finanzas y ritmo' },
    ],
    lensGroupAria: 'Enfoque del dosier de relocalización',
    zeroPiiBadge: 'Síntesis cero PII',
    composeIdle: 'Generar lectura IA en español',
    composeLoading: 'Redactando lectura IA…',
    composeRefresh: 'Actualizar lectura IA',
    copySummary: 'Copiar resumen ciudad #01',
    copiedSummary: 'Resumen #01 copiado',
    rateLimited: 'Límite temporal alcanzado. Tu dosier editorial local sigue disponible abajo.',
    unavailableFallback:
      'La síntesis IA en vivo no está disponible ahora mismo. Mostrando tu Edición Observatorio local.',
    liveReady: 'Lectura editorial generada en español sin enviar datos personales de nacimiento.',
    localReady:
      'Redactado localmente con la Edición Observatorio (cero envío de datos de nacimiento).',
    networkError:
      'No pudimos conectar con el servicio IA en este momento. Tu dosier local completo sigue listo.',
    copiedNote: (city) => `Se copió el resumen en texto de ${city} (#01).`,
    copyUnavailable: 'El acceso al portapapeles no está disponible en este navegador.',
    copyFailed: 'No se pudo copiar automáticamente. Selecciona el texto del resumen #01.',
    horizonLeadMeta: (rank) => `Horizonte 0${rank} · Vista gratuita completa`,
    horizonRunnerMeta: (rank) => `Horizonte 0${rank}`,
    resonanceLabel: 'Afinidad',
    careerHeading: 'Carrera y vocación pública',
    loveHeading: 'Amor y pertenencia',
    wealthHeading: 'Finanzas y ritmo diario',
    shadowLabel: 'Ritmo y cautela',
    ritualLabel: 'Prueba inicial de 72 h / 5 días',
    runnerLockNote: 'Carrera, Amor, Finanzas y plan completo en el informe PDF de 20 ciudades',
    runnerAria: 'Vista de contraste para ciudades #02 y #03',
    warningsAria: 'Línea de cautela y límites prácticos',
    boundaryPrefix: 'Regla de límite:',
    extraWarnings: (count) =>
      `${count} ${count === 1 ? 'zona adicional de mayor fricción figura' : 'zonas adicionales de mayor fricción figuran'} en tu informe PDF de 20 ciudades.`,
    exactKm: ' · 0 km (exacta)',
    timingAria: 'Vista previa de tiempos de relocalización',
    timingHeading: 'Ventanas de relocalización a 12 meses',
    lockedQuartersLabel: 'Meses 4–12 · Q2–Q4',
    fullEditionPill: 'Edición completa',
    privacySummary: 'Inspeccionar telemetría cero PII enviada a la IA',
    privacyNote:
      'Tu fecha, hora, lugar de nacimiento, coordenadas y nombre se quedan estrictamente en tu navegador y jamás se envían ni guardan. Solo se utilizan los datos anónimos de ciudades y líneas debajo:',
    bridgeKicker: 'Globo 3D y 48 líneas gratis · Informe PDF opcional en pago único',
    bridgeTitle: 'Más allá de tu Top 3: desbloquea tu informe PDF imprimible de 20 ciudades',
    bridgeGapCities: '17 ciudades adicionales ordenadas (#04–#20):',
    bridgeGapStability: 'Auditoría horaria de ±15 minutos:',
    bridgeGapTiming: 'Calendario completo de 12 meses (Q1–Q4) e impresión A4 en PDF:',
    bridgeSampleLink: 'Ver un capítulo completo de muestra',
    bridgeDeliveryNote:
      'Al confirmarse el pago único, abre tu informe de 20 ciudades aquí mismo y guárdalo en PDF.',
    bridgePriceLive:
      'Pago único de US$19 antes de impuestos (Parejas US$29 / Círculo US$49; capítulo de cumpleaños opcional +US$7 desmarcado por defecto). Sin suscripción.',
    bridgePriceNeutral:
      'Edición digital Personal en pago único, sin suscripción. Consulta el precio vigente dentro de tu atlas.',
    bridgePrivacyNote: 'Tu fecha, hora y coordenadas permanecen exclusivamente en este navegador.',
    defaultSecondaryLive: 'Ver informe Personal — US$19 pago único',
    defaultSecondaryNeutral: 'Preparar mi informe Personal',
    defaultFreeExit: 'Seguir comparando en el globo 3D gratis',
    stabilityFallback:
      'Verifica cada ciudad candidata bajo un margen de ±15 minutos en tu hora natal antes de alquilar.',
    stabilityLine: (sensitive, high, spread) =>
      `${sensitive} destinos sensibles al minuto natal junto a ${high} anclas de alta estabilidad (variación media ${spread} pts en 291 ciudades).`,
    summaryHeader: (city, country) => `Resumen MapYourStars Horizonte #01 — ${city}, ${country}`,
    summaryScore: (score, line) => `Puntaje: ${score}/100 | ${line}`,
    summaryRitual: (ritual) => `Prueba inicial: ${ritual}`,
    summaryDisclaimer:
      'Nota: Solo para reflexión simbólica y exploración cultural; no constituye asesoramiento médico, legal, financiero ni predicción del futuro.',
    modalTitle: 'Dosier de relocalización de 3 ciudades',
    modalStamp: 'Vista editorial gratuita',
    modalCloseAria: 'Cerrar vista previa del dosier',
    modalCloseLabel: 'Cerrar',
  },
  'pt-BR': {
    focusOptions: [
      { id: 'Overall', label: 'Visão geral' },
      { id: 'Career', label: 'Carreira e vocação' },
      { id: 'Love', label: 'Amor e vínculos' },
      { id: 'Wealth', label: 'Finanças e ritmo' },
    ],
    lensGroupAria: 'Foco do dossiê de relocação',
    zeroPiiBadge: 'Síntese zero PII',
    composeIdle: 'Gerar leitura IA em português',
    composeLoading: 'Gerando leitura IA…',
    composeRefresh: 'Atualizar leitura IA',
    copySummary: 'Copiar resumo cidade #01',
    copiedSummary: 'Resumo #01 copiado',
    rateLimited: 'Limite temporário atingido. Seu dossiê editorial local segue pronto abaixo.',
    unavailableFallback:
      'A síntese IA ao vivo está indisponível no momento. Exibindo sua Edição Observatório local.',
    liveReady: 'Leitura editorial gerada em português sem enviar seus dados pessoais de nascimento.',
    localReady:
      'Gerado localmente com a Edição Observatório (zero dados pessoais de nascimento enviados).',
    networkError:
      'Não foi possível conectar ao servidor de síntese agora. Seu dossiê local completo continua disponível.',
    copiedNote: (city) => `Resumo em texto de ${city} (#01) copiado.`,
    copyUnavailable: 'A área de transferência não está disponível neste navegador.',
    copyFailed: 'Não foi possível copiar automaticamente. Selecione o texto do resumo #01.',
    horizonLeadMeta: (rank) => `Horizonte 0${rank} · Prévia gratuita completa`,
    horizonRunnerMeta: (rank) => `Horizonte 0${rank}`,
    resonanceLabel: 'Sintonia',
    careerHeading: 'Carreira e vocação pública',
    loveHeading: 'Amor e pertencimento',
    wealthHeading: 'Finanças e ritmo diário',
    shadowLabel: 'Ritmo e atenção',
    ritualLabel: 'Teste inicial de 72h / 5 dias',
    runnerLockNote: 'Carreira, Amor, Finanças e plano completo no relatório PDF de 20 cidades',
    runnerAria: 'Prévia comparativa das cidades #02 e #03',
    warningsAria: 'Linha de cautela e limites práticos',
    boundaryPrefix: 'Regra de limite:',
    extraWarnings: (count) =>
      `${count} ${count === 1 ? 'zona adicional de maior pressão está mapeada' : 'zonas adicionais de maior pressão estão mapeadas'} no seu relatório PDF de 20 cidades.`,
    exactKm: ' · 0 km (exata)',
    timingAria: 'Prévia de janelas de relocação',
    timingHeading: 'Janelas de relocação nos próximos 12 meses',
    lockedQuartersLabel: 'Meses 4–12 · Q2–Q4',
    fullEditionPill: 'Edição completa',
    privacySummary: 'Inspecionar telemetria zero PII enviada à IA',
    privacyNote:
      'Sua data, horário, cidade natal, coordenadas e nome ficam estritamente no seu navegador e nunca são transmitidos ou salvos. Apenas os dados anônimos de cidades e linhas abaixo são enviados:',
    bridgeKicker: 'Globo 3D e 48 linhas grátis · Relatório PDF opcional em pagamento único',
    bridgeTitle: 'Além do seu Top 3: desbloqueie o relatório PDF completo de 20 cidades',
    bridgeGapCities: 'Mais 17 cidades ranqueadas (#04–#20):',
    bridgeGapStability: 'Auditoria de horário natal (±15 minutos):',
    bridgeGapTiming: 'Calendário completo de 12 meses (Q1–Q4) e PDF pronto para imprimir:',
    bridgeSampleLink: 'Ver um capítulo completo de exemplo',
    bridgeDeliveryNote:
      'Após a confirmação do pagamento único, abra seu relatório de 20 cidades aqui mesmo e baixe o PDF.',
    bridgePriceLive:
      'Pagamento único de US$ 19 antes de impostos (Casal US$ 29 / Círculo US$ 49; capítulo de aniversário opcional +US$ 7 desmarcado por padrão). Sem assinatura.',
    bridgePriceNeutral:
      'Edição digital Personal em pagamento único, sem assinatura. Confira o preço em dólar dentro do seu atlas.',
    bridgePrivacyNote: 'Sua data, hora e coordenadas ficam apenas neste navegador.',
    defaultSecondaryLive: 'Ver relatório Personal — US$ 19 único',
    defaultSecondaryNeutral: 'Montar meu relatório Personal',
    defaultFreeExit: 'Continuar comparando no globo 3D grátis',
    stabilityFallback:
      'Cheque cada cidade favorita sob uma variação de ±15 minutos no horário de nascimento antes de fechar aluguel.',
    stabilityLine: (sensitive, high, spread) =>
      `${sensitive} destinos sensíveis ao horário natal ao lado de ${high} âncoras de alta estabilidade (variação média de ${spread} pts em 291 cidades).`,
    summaryHeader: (city, country) => `Resumo MapYourStars Horizonte #01 — ${city}, ${country}`,
    summaryScore: (score, line) => `Escore: ${score}/100 | ${line}`,
    summaryRitual: (ritual) => `Teste inicial: ${ritual}`,
    summaryDisclaimer:
      'Nota: Apenas para reflexão simbólica e autoconhecimento; não substitui aconselhamento médico, jurídico, financeiro nem faz previsões garantidas.',
    modalTitle: 'Dossiê de relocação de 3 cidades',
    modalStamp: 'Prévia editorial gratuita',
    modalCloseAria: 'Fechar prévia do dossiê',
    modalCloseLabel: 'Fechar',
  },
};

function firstSentence(text: string): string {
  const match = text.match(/^[^.!?]+[.!?]/);
  return match ? match[0].trim() : text;
}

export interface AiRelocationDossierPanelProps {
  /** Strictly non-PII astrological telemetry built via buildSafeDossierPayload */
  payload: SanitizedAiDossierInput;
  /** Locale for UI labels and /api/ai-dossier synthesis ('en' | 'es' | 'pt-BR') */
  locale?: AiDossierLocale;
  /** Optional display context label (e.g. 'Specimen Archive · Taylor Swift' or 'Your Current Atlas') */
  contextLabel?: string;
  /** Allow switching the dossier lens interactively */
  onChangeFocus?: (focus: DossierFocus) => void;
  /** Primary action to open the full 20-city monograph / studio */
  onSecondaryAction?: () => void;
  secondaryActionLabel?: string;
  /** Optional free-tier exit control inside the conversion bridge */
  onFreeExit?: () => void;
  freeExitLabel?: string;
  /** Controls whether the conversion bridge displays live $19 pricing or price-neutral SSR copy */
  pricingMode?: 'monograph-bridge' | 'price-neutral';
  /** Optional heading level tag context */
  headingId?: string;
}

export function AiRelocationDossierPanel({
  payload,
  locale: localeProp,
  contextLabel,
  onChangeFocus,
  onSecondaryAction,
  secondaryActionLabel,
  onFreeExit,
  freeExitLabel,
  pricingMode = 'monograph-bridge',
  headingId = 'ai-relocation-dossier-heading',
}: AiRelocationDossierPanelProps) {
  const locale = normalizeAiLocale(localeProp ?? payload.locale);
  const ui = DOSSIER_UI_COPY[locale];
  const isPriceNeutral = pricingMode === 'price-neutral';
  const resolvedSecondaryLabel =
    secondaryActionLabel ??
    (isPriceNeutral ? ui.defaultSecondaryNeutral : ui.defaultSecondaryLive);
  const resolvedFreeExitLabel = freeExitLabel ?? ui.defaultFreeExit;
  const [localFocus, setLocalFocus] = useState<DossierFocus>(payload.focus);
  const effectiveFocus = onChangeFocus ? payload.focus : localFocus;

  const effectivePayload = useMemo<SanitizedAiDossierInput>(
    () => ({
      ...payload,
      locale,
      focus: effectiveFocus,
    }),
    [payload, locale, effectiveFocus],
  );

  // Instant deterministic editorial synthesis on first paint — zero blank state or layout shift.
  const deterministicDossier = useMemo(
    () => buildDeterministicDossier(effectivePayload, '2027-01-01T00:00:00.000Z'),
    [effectivePayload],
  );

  const [liveDossier, setLiveDossier] = useState<AiRelocationDossier | null>(null);
  const [liveKey, setLiveKey] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'fallback' | 'error'>('idle');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const payloadKey = useMemo(
    () =>
      JSON.stringify({
        locale: effectivePayload.locale,
        focus: effectivePayload.focus,
        cities: effectivePayload.topCities.map((c) => `${c.name}:${c.overallScore}`),
        warnings: effectivePayload.warningCities.map((w) => `${w.name}:${w.planet}${w.angle}`),
      }),
    [effectivePayload],
  );

  const dossier = liveDossier && liveKey === payloadKey ? liveDossier : deterministicDossier;

  useEffect(() => {
    setCopyState('idle');
    if (liveKey && liveKey !== payloadKey) {
      setStatus('idle');
      setStatusNote(null);
    }
  }, [payloadKey, liveKey]);

  const handleSelectFocus = (nextFocus: DossierFocus) => {
    if (onChangeFocus) {
      onChangeFocus(nextFocus);
    } else {
      setLocalFocus(nextFocus);
    }
  };

  const handleSynthesizeLive = async () => {
    setStatus('loading');
    setStatusNote(null);

    try {
      const response = await fetch('/api/ai-dossier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify(effectivePayload),
      });

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        locale?: AiDossierLocale;
        fallbackUsed?: boolean;
        dossier?: AiRelocationDossier;
        error?: string;
      } | null;

      if (!response.ok || !data?.ok || !data.dossier) {
        setStatus('error');
        setStatusNote(
          data?.error === 'rate_limited' ? ui.rateLimited : ui.unavailableFallback,
        );
        return;
      }

      setLiveDossier(data.dossier);
      setLiveKey(payloadKey);
      if (data.dossier.mode === 'live-ai') {
        setStatus('ready');
        setStatusNote(ui.liveReady);
      } else {
        setStatus('fallback');
        setStatusNote(ui.localReady);
      }
    } catch {
      setStatus('error');
      setStatusNote(ui.networkError);
    }
  };

  const leadChapter = dossier.cityChapters[0];
  const runnerChapters = dossier.cityChapters.slice(1);
  const primaryWarning = dossier.warningLinesBrief.zones[0];
  const additionalWarningsCount = Math.max(0, dossier.warningLinesBrief.zones.length - 1);
  const q1Quarter = dossier.twelveMonthTimeline[0];
  const lockedQuarters = dossier.twelveMonthTimeline.slice(1);

  const handleCopyLeadSummary = async () => {
    if (!leadChapter) return;
    const summaryText = [
      ui.summaryHeader(leadChapter.cityName, leadChapter.country),
      ui.summaryScore(leadChapter.score, leadChapter.leadLineLabel),
      leadChapter.emotionalAtmosphere,
      leadChapter.watchOut,
      ui.summaryRitual(leadChapter.firstStepRitual),
      ui.summaryDisclaimer,
    ].join('\n');

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setCopyState('copied');
        setStatusNote(ui.copiedNote(leadChapter.cityName));
        return;
      }
      setCopyState('failed');
      setStatusNote(ui.copyUnavailable);
    } catch {
      setCopyState('failed');
      setStatusNote(ui.copyFailed);
    }
  };

  const stabilityLine = effectivePayload.stabilitySummary
    ? ui.stabilityLine(
        effectivePayload.stabilitySummary.sensitiveCount,
        effectivePayload.stabilitySummary.highCount,
        effectivePayload.stabilitySummary.averageSpread,
      )
    : ui.stabilityFallback;

  const isSensitivityPlaceholder =
    primaryWarning?.lineLabel === 'Birth-time sensitivity buffer' ||
    primaryWarning?.lineLabel.includes('±15 min');

  return (
    <section className="ai-dossier-sheet" aria-labelledby={headingId} lang={locale}>
      {/* Top Editorial Masthead & Controls */}
      <header className="ai-dossier-sheet__masthead">
        <div className="ai-dossier-sheet__kicker-row">
          <span className="ai-dossier-sheet__edition-badge">
            <Compass size={13} aria-hidden="true" />
            <span>{dossier.modelLabel}</span>
          </span>
          {contextLabel && <span className="ai-dossier-sheet__context">{contextLabel}</span>}
          <span className="ai-dossier-sheet__privacy-pill">
            <ShieldCheck size={12} aria-hidden="true" />
            <span>{ui.zeroPiiBadge}</span>
          </span>
        </div>

        <h2
          id={headingId}
          className="ai-dossier-sheet__title"
          style={{ scrollMarginTop: '90px' }}
        >
          {dossier.title}
        </h2>
        <p className="ai-dossier-sheet__subtitle">{dossier.subtitle}</p>

        {/* Interactive Focus Lens Switcher & Action Bar */}
        <div className="ai-dossier-sheet__controls no-print">
          <div className="ai-dossier-sheet__lens-group" role="group" aria-label={ui.lensGroupAria}>
            {ui.focusOptions.map((opt) => {
              const active = effectiveFocus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  className={`ai-dossier-pill ${active ? 'ai-dossier-pill--active' : ''}`}
                  onClick={() => handleSelectFocus(opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="ai-dossier-sheet__actions">
            <button
              type="button"
              className="monograph-btn monograph-btn--bronze"
              onClick={handleSynthesizeLive}
              disabled={status === 'loading'}
            >
              <RotateCcw
                size={13}
                className={status === 'loading' ? 'ai-dossier-spin' : undefined}
                aria-hidden="true"
              />
              <span>
                {status === 'loading'
                  ? ui.composeLoading
                  : status === 'ready'
                    ? ui.composeRefresh
                    : ui.composeIdle}
              </span>
            </button>
            {leadChapter && (
              <button
                type="button"
                className="monograph-btn monograph-btn--paper-outline"
                onClick={handleCopyLeadSummary}
              >
                {copyState === 'copied' ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                <span>{copyState === 'copied' ? ui.copiedSummary : ui.copySummary}</span>
              </button>
            )}
          </div>
        </div>

        {statusNote && (
          <p
            role="status"
            aria-live="polite"
            className={`ai-dossier-sheet__status ${
              status === 'error' || copyState === 'failed' ? 'ai-dossier-sheet__status--warn' : ''
            }`}
          >
            {(status === 'ready' || copyState === 'copied') && <Check size={13} aria-hidden="true" />}
            <span>{statusNote}</span>
          </p>
        )}
      </header>

      {/* Opening Editorial Letter */}
      <div className="ai-dossier-letter">
        <p className="ai-dossier-letter__opening">{dossier.emotionalOpening}</p>
        <p className="ai-dossier-letter__arc">{dossier.threeCityArc}</p>
      </div>

      {/* Horizon #01 Full Aha Chapter + #02/#03 Contrast Preview Strip */}
      <div className="ai-dossier-cities">
        {leadChapter && (
          <div className="ai-dossier-chapters">
            <div
              role="region"
              className="ai-dossier-chapter"
              aria-label={`City ${leadChapter.rank}: ${leadChapter.cityName}`}
            >
              <div className="ai-dossier-chapter__head">
                <div>
                  <div className="ai-dossier-chapter__meta">
                    <span>{ui.horizonLeadMeta(leadChapter.rank)}</span>
                    <span>·</span>
                    <span>{leadChapter.archetypeTitle}</span>
                    <span>·</span>
                    <span className="ai-dossier-mono">{leadChapter.leadLineLabel}</span>
                  </div>
                  <h3 className="ai-dossier-chapter__city">
                    {leadChapter.cityName}, <span>{leadChapter.country}</span>
                  </h3>
                </div>
                <div className="ai-dossier-chapter__score">
                  <span className="ai-dossier-chapter__score-num">{leadChapter.score}</span>
                  <span className="ai-dossier-chapter__score-label">{ui.resonanceLabel}</span>
                </div>
              </div>

              <p className="ai-dossier-chapter__atmosphere">{leadChapter.emotionalAtmosphere}</p>

              {/* Career / Love / Wealth Editorial Triptych */}
              <div className="ai-dossier-triptych">
                <div className="ai-dossier-triptych__col">
                  <h4>{ui.careerHeading}</h4>
                  <p>{leadChapter.careerNarrative}</p>
                </div>
                <div className="ai-dossier-triptych__col">
                  <h4>{ui.loveHeading}</h4>
                  <p>{leadChapter.loveNarrative}</p>
                </div>
                <div className="ai-dossier-triptych__col">
                  <h4>{ui.wealthHeading}</h4>
                  <p>{leadChapter.wealthNarrative}</p>
                </div>
              </div>

              <div className="ai-dossier-chapter__footnotes">
                <div className="ai-dossier-note ai-dossier-note--gentle">
                  <strong>{ui.shadowLabel}</strong>
                  <span>{leadChapter.watchOut}</span>
                </div>
                <div className="ai-dossier-note ai-dossier-note--ritual">
                  <strong>{ui.ritualLabel}</strong>
                  <span>{leadChapter.firstStepRitual}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {runnerChapters.length > 0 && (
          <div className="ai-dossier-runners" aria-label={ui.runnerAria}>
            {runnerChapters.map((chapter) => (
              <div key={`${chapter.cityName}-preview-${chapter.rank}`} className="ai-dossier-runner-card">
                <div className="ai-dossier-runner-card__head">
                  <div>
                    <div className="ai-dossier-runner-card__meta">
                      <span className="ai-dossier-mono">{ui.horizonRunnerMeta(chapter.rank)}</span>
                      <span>·</span>
                      <span>{chapter.archetypeTitle}</span>
                    </div>
                    <h4 className="ai-dossier-runner-card__city">
                      {chapter.cityName}, <span>{chapter.country}</span>
                    </h4>
                  </div>
                  <span className="ai-dossier-city-tab__score ai-dossier-mono">{chapter.score}</span>
                </div>
                <div className="ai-dossier-runner-card__line ai-dossier-mono">{chapter.leadLineLabel}</div>
                <p className="ai-dossier-runner-card__excerpt">
                  {firstSentence(chapter.emotionalAtmosphere)}
                </p>
                <p className="ai-dossier-runner-card__note">
                  <Lock size={12} aria-hidden="true" />
                  <span>{ui.runnerLockNote}</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Single High-Pressure Warning Line Hook */}
      {primaryWarning && (
        <section className="ai-dossier-warnings" aria-label={ui.warningsAria}>
          <div className="ai-dossier-section-head">
            <AlertTriangle size={15} className="ai-dossier-icon--caution" aria-hidden="true" />
            <h3>{dossier.warningLinesBrief.headline}</h3>
          </div>
          <p className="ai-dossier-section-intro">{dossier.warningLinesBrief.summary}</p>

          <div className="ai-dossier-warning-list">
            <div
              key={`${primaryWarning.cityName}-${primaryWarning.lineLabel}`}
              className="ai-dossier-warning-row"
            >
              <div className="ai-dossier-warning-row__head">
                <strong>
                  {primaryWarning.cityName}, {primaryWarning.country}
                </strong>
                <span className="ai-dossier-mono ai-dossier-warning-row__line">
                  {primaryWarning.lineLabel}
                  {!isSensitivityPlaceholder
                    ? primaryWarning.distanceKm === 0
                      ? ui.exactKm
                      : ` · ${primaryWarning.distanceKm} km`
                    : ''}
                </span>
              </div>
              <p className="ai-dossier-warning-row__heavy">{primaryWarning.whatFeelsHeavy}</p>
              <p className="ai-dossier-warning-row__rule">
                <strong>{ui.boundaryPrefix}</strong> {primaryWarning.boundaryRule}
              </p>
            </div>
          </div>

          {additionalWarningsCount > 0 && (
            <p className="ai-dossier-section-more">
              <Lock size={12} aria-hidden="true" />
              <span>{ui.extraWarnings(additionalWarningsCount)}</span>
            </p>
          )}
        </section>
      )}

      {/* Q1 Timing Window + Q2–Q4 Cliffhanger Preview */}
      {q1Quarter && (
        <section className="ai-dossier-timeline" aria-label={ui.timingAria}>
          <div className="ai-dossier-section-head">
            <CalendarClock size={15} className="ai-dossier-icon--bronze" aria-hidden="true" />
            <h3>{ui.timingHeading}</h3>
          </div>

          <div className="ai-dossier-timing-grid">
            <div className="ai-dossier-quarter">
              <div className="ai-dossier-quarter__top">
                <span className="ai-dossier-mono ai-dossier-quarter__label">
                  {q1Quarter.quarterLabel}
                </span>
                <span className="ai-dossier-quarter__city">{q1Quarter.recommendedCity}</span>
              </div>
              <h4 className="ai-dossier-quarter__title">{q1Quarter.windowTitle}</h4>
              <div className="ai-dossier-quarter__transit">{q1Quarter.activeTransit}</div>
              <p className="ai-dossier-quarter__guidance">{q1Quarter.guidance}</p>
            </div>

            {lockedQuarters.length > 0 && (
              <div className="ai-dossier-quarter ai-dossier-quarter--locked">
                <div className="ai-dossier-quarter__top">
                  <span className="ai-dossier-mono ai-dossier-quarter__label">
                    {ui.lockedQuartersLabel}
                  </span>
                  <span className="ai-dossier-quarter__lock-pill">
                    <Lock size={11} aria-hidden="true" />
                    <span>{ui.fullEditionPill}</span>
                  </span>
                </div>
                <p className="ai-dossier-quarter__guidance">
                  {dossier.monographBridgeTeaser.timingCliffhanger}
                </p>
                <ul className="ai-dossier-quarter__list">
                  {lockedQuarters.map((q) => (
                    <li key={q.quarterLabel}>
                      <span className="ai-dossier-mono">{q.quarterLabel}</span>
                      <span>
                        {q.windowTitle} · {q.recommendedCity}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Zero-PII Inspector + Closing Reflection + $19 Conversion Bridge */}
      <footer className="ai-dossier-sheet__footer">
        <details className="ai-dossier-privacy-details no-print">
          <summary>{ui.privacySummary}</summary>
          <p className="ai-dossier-privacy-details__note">{ui.privacyNote}</p>
          <pre className="ai-dossier-privacy-details__json">
            {JSON.stringify(effectivePayload, null, 2)}
          </pre>
        </details>

        <section
          className="ai-dossier-bridge no-print"
          aria-labelledby={`${headingId}-bridge-title`}
        >
          <div className="ai-dossier-bridge__kicker">
            <Lock size={13} aria-hidden="true" />
            <span>{ui.bridgeKicker}</span>
          </div>
          <h3 id={`${headingId}-bridge-title`} className="ai-dossier-bridge__title">
            {ui.bridgeTitle}
          </h3>

          <ul className="ai-dossier-bridge__gaps">
            <li>
              <strong>{ui.bridgeGapCities}</strong> {dossier.monographBridgeTeaser.city4To20Hook}
            </li>
            <li>
              <strong>{ui.bridgeGapStability}</strong> {stabilityLine}
            </li>
            <li>
              <strong>{ui.bridgeGapTiming}</strong> {dossier.monographBridgeTeaser.timingCliffhanger}
            </li>
          </ul>

          <ul className="ai-dossier-bridge__trust">
            <li>
              <a href="/sample-report/#personal">{ui.bridgeSampleLink}</a>
            </li>
            <li>{ui.bridgeDeliveryNote}</li>
            <li>{isPriceNeutral ? ui.bridgePriceNeutral : ui.bridgePriceLive}</li>
            <li>{ui.bridgePrivacyNote}</li>
          </ul>

          {(onFreeExit || onSecondaryAction) && (
            <div className="ai-dossier-bridge__actions">
              {onFreeExit && (
                <button
                  type="button"
                  className="monograph-btn monograph-btn--paper-outline ai-dossier-bridge__btn"
                  onClick={onFreeExit}
                >
                  <span>{resolvedFreeExitLabel}</span>
                </button>
              )}
              {onSecondaryAction && resolvedSecondaryLabel && (
                <button
                  type="button"
                  className="monograph-btn monograph-btn--gold ai-dossier-bridge__btn"
                  onClick={onSecondaryAction}
                >
                  <span>{resolvedSecondaryLabel}</span>
                </button>
              )}
            </div>
          )}
        </section>

        <p className="ai-dossier-sheet__closing">{dossier.closingNote}</p>
      </footer>
    </section>
  );
}

export interface AiRelocationDossierModalProps {
  open: boolean;
  onClose: () => void;
  payload: SanitizedAiDossierInput;
  locale?: AiDossierLocale;
  contextLabel?: string;
  onChangeFocus?: (focus: DossierFocus) => void;
  onOpenFullMonograph?: () => void;
  returnFocusRef?: MutableRefObject<HTMLElement | null>;
}

export function AiRelocationDossierModal({
  open,
  onClose,
  payload,
  locale: localeProp,
  contextLabel,
  onChangeFocus,
  onOpenFullMonograph,
  returnFocusRef,
}: AiRelocationDossierModalProps) {
  const locale = normalizeAiLocale(localeProp ?? payload.locale);
  const ui = DOSSIER_UI_COPY[locale];
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const skipFocusRestoreRef = useRef(false);

  useModalDialog({
    open,
    dialogRef,
    initialFocusRef: closeBtnRef,
    onClose,
    skipFocusRestoreRef,
    returnFocusRef,
  });

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="monograph-backdrop ai-dossier-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-ai-dossier-heading"
    >
      <div className="monograph-toolbar no-print">
        <div className="monograph-toolbar__left">
          <div className="monograph-toolbar__title-wrap">
            <span className="monograph-toolbar__title">{ui.modalTitle}</span>
            <span className="monograph-edition-stamp">{ui.modalStamp}</span>
          </div>
        </div>
        <div className="monograph-toolbar__actions">
          <button
            ref={closeBtnRef}
            type="button"
            className="monograph-btn monograph-btn--ghost monograph-toolbar__close"
            onClick={onClose}
            aria-label={ui.modalCloseAria}
          >
            <X size={15} aria-hidden="true" />
            <span>{ui.modalCloseLabel}</span>
          </button>
        </div>
      </div>

      <div className="monograph-scroll">
        <div className="monograph-book ai-dossier-modal-book">
          <AiRelocationDossierPanel
            payload={payload}
            locale={locale}
            contextLabel={contextLabel}
            onChangeFocus={onChangeFocus}
            headingId="studio-ai-dossier-heading"
            onFreeExit={onClose}
            freeExitLabel={ui.defaultFreeExit}
            onSecondaryAction={
              onOpenFullMonograph
                ? () => {
                    skipFocusRestoreRef.current = true;
                    onClose();
                    onOpenFullMonograph();
                  }
                : undefined
            }
            secondaryActionLabel={onOpenFullMonograph ? ui.defaultSecondaryLive : undefined}
          />
        </div>
      </div>
    </div>
  );
}
