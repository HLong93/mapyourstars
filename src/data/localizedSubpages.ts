import type { LocalizedSubpageKind, Wave1Locale } from '../seo/homeLocales';
import type { FaqEntry } from '../seo/routesManifest';

export interface CityPresetPair {
  readonly id: string;
  readonly label: string;
  readonly cityAId: string;
  readonly cityBId: string;
  readonly note: string;
}

export interface LocalizedSubpageCopy {
  readonly lang: Wave1Locale;
  readonly htmlLang: 'es' | 'pt-BR';
  readonly aiLocale: 'es' | 'pt-BR';
  readonly kind: LocalizedSubpageKind;
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly breadcrumbHome: string;
  readonly breadcrumbCurrent: string;
  readonly kicker: string;
  readonly h1: string;
  readonly lead: string;
  readonly primaryCta: string;
  readonly globeCtaLabel: string;
  readonly globeCtaHref: string;
  readonly trustNote: string;
  readonly toolHeading: string;
  readonly toolIntro: string;
  readonly pillarsHeading: string;
  readonly pillars: readonly { title: string; body: string }[];
  readonly offerTitle: string;
  readonly offerBody: string;
  readonly offerCta: string;
  readonly disclaimer: string;
  readonly faqHeading: string;
  readonly faqs: readonly FaqEntry[];
  readonly relatedHeading: string;
  readonly relatedLinks: readonly { href: string; label: string; summary: string }[];
  readonly pairPresets?: readonly CityPresetPair[];
}

export const ES_DISCLAIMER =
  'Solo para reflexión simbólica y exploración cultural; no constituye asesoramiento médico, legal, financiero ni predicción del futuro.';

export const PT_DISCLAIMER =
  'Apenas para reflexão simbólica e autoconhecimento; não substitui aconselhamento médico, jurídico, financeiro nem faz previsões garantidas.';

export const LOCALIZED_SUBPAGE_COPY: Record<
  `${Wave1Locale}-${LocalizedSubpageKind}`,
  LocalizedSubpageCopy
> = {
  'es-best-places': {
    lang: 'es',
    htmlLang: 'es',
    aiLocale: 'es',
    kind: 'best-places',
    path: '/es/donde-vivir-astrologia/',
    title: 'Dónde vivir según tu carta natal: 291 ciudades | MapYourStars',
    description:
      'Calcula gratis dónde vivir según tu carta natal y astrocartografía. Puntúa 291 ciudades por Carrera, Amor, Finanzas, Paz y Nómada con lectura IA en español.',
    breadcrumbHome: 'Inicio (Español)',
    breadcrumbCurrent: 'Dónde vivir según tu carta natal',
    kicker: 'ATLAS DE 291 CIUDADES · 48 LÍNEAS PLANETARIAS · VSOP87',
    h1: 'Dónde vivir según tu carta natal: explora 291 ciudades con astrocartografía',
    lead: 'Pasa de consejos genéricos a una lista transparente y verificable. Puntúa 291 destinos del mundo en Carrera, Amor, Finanzas, Paz y vida nómada con tus 48 líneas planetarias y obtén una lectura editorial IA en español, sin registro.',
    primaryCta: 'Calcular mis mejores ciudades abajo',
    globeCtaLabel: 'Abrir globo 3D gratis',
    globeCtaHref: '/?intent=fresh-start',
    trustNote: 'Sin registro · Cálculo 100% en tu navegador · Cero envío de fecha u hora de nacimiento.',
    toolHeading: 'Calcula tu ranking de ciudades y lectura IA en español',
    toolIntro:
      'Ingresa tus datos natales o carga una carta de ejemplo para ver tus 5 mejores ciudades en tiempo real y redactar un dosier editorial de 3 horizontes en español.',
    pillarsHeading: 'Cómo evaluar una ciudad antes de mudarte',
    pillars: [
      {
        title: 'Cinco ejes transparentes (0–100)',
        body: 'Cada ciudad se evalúa en Carrera, Amor, Finanzas, Paz y Nómada combinando las 48 líneas planetarias (12 cuerpos, incluidos Quirón y Nodo Norte) con atenuación suave hasta 350 km.',
      },
      {
        title: 'Medio Cielo (MC) vs. Fondo del Cielo (IC)',
        body: 'Las líneas de Sol o Júpiter en el Medio Cielo (MC) favorecen visibilidad profesional y proyectos; Luna o Venus en el Fondo del Cielo (IC) priorizan descanso, hogar y estabilidad emocional.',
      },
      {
        title: 'Zonas de alta intensidad con honestidad',
        body: 'Si Saturno, Marte o Plutón cruzan cerca de una ciudad candidata, señalamos la distancia exacta para que pruebes una estancia corta con límites claros en lugar de improvisar.',
      },
      {
        title: 'Sensibilidad horaria de ±15 minutos',
        body: 'Una diferencia de 15 minutos en tu partida de nacimiento mueve el horizonte unos 330–400 km. Revisa siempre qué destinos se mantienen firmes antes de firmar un contrato.',
      },
    ],
    offerTitle: '¿Quieres ver más allá de tu Top 3? Informe PDF completo de 20 ciudades',
    offerBody:
      'El globo 3D interactivo, tus 48 líneas planetarias y el ranking rápido son gratuitos. Si planeas una mudanza real, el informe PDF imprimible de 20 ciudades (edición Personal) añade del puesto #04 al #20, auditoría horaria de ±15 minutos y calendario de tránsitos por US$19 en pago único, sin suscripción.',
    offerCta: 'Ver informe de muestra (US$19 pago único)',
    disclaimer: ES_DISCLAIMER,
    faqHeading: 'Preguntas frecuentes sobre dónde vivir según tu carta natal',
    faqs: [
      {
        question: '¿Cómo calcula MapYourStars las mejores ciudades para vivir?',
        answer:
          'Calcula tus 48 líneas planetarias con astronomía determinista VSOP87 en tu navegador y mide la distancia esférica a cada una de las 291 ciudades del atlas. Dentro de un orbe de 350 km, cada planeta y ángulo (MC, IC, ASC, DSC) aporta peso a Carrera, Amor, Finanzas, Paz y Nómada.',
      },
      {
        question: '¿Qué líneas planetarias suelen destacarse para mudarse por trabajo?',
        answer:
          'Sol en Medio Cielo (MC), Júpiter en MC o Ascendente (ASC) y Mercurio en MC suelen liderar el eje de Carrera, porque asocian visibilidad profesional, contactos internacionales y claridad de comunicación.',
      },
      {
        question: '¿Qué pasa si solo conozco mi hora de nacimiento aproximada?',
        answer:
          'La rotación de la Tierra desplaza los ángulos aproximadamente 1 grado cada 4 minutos. Si tu hora tiene un margen de 15 a 30 minutos, compara ambos extremos y prioriza ciudades con alta estabilidad.',
      },
      {
        question: '¿El cálculo en español guarda mi fecha de nacimiento?',
        answer:
          'No. Tu fecha, hora y lugar de nacimiento nunca salen de tu navegador. Incluso al generar el dosier IA en español, el servidor solo recibe nombres de ciudades, distancias y puntajes anónimos.',
      },
      {
        question: '¿La astrocartografía reemplaza investigar visados o costo de vida?',
        answer:
          'Nunca. Sirve para ordenar hipótesis y explorar afinidades simbólicas, siempre acompañada de presupuesto real, visado, seguridad, clima y una visita de prueba.',
      },
    ],
    relatedHeading: 'Sigue explorando en español',
    relatedLinks: [
      {
        href: '/es/astrocartografia-amor/',
        label: 'Astrocartografía para el amor (Línea de Venus) →',
        summary: 'Aísla tus líneas de Venus, Luna y Descendente (DSC) para explorar ciudades de mayor calidez relacional.',
      },
      {
        href: '/es/comparar-ciudades/',
        label: 'Comparar dos ciudades cara a cara →',
        summary: 'Compara Ciudad de México vs Madrid o Lisboa vs Tokio con tu misma carta natal.',
      },
      {
        href: '/es/',
        label: 'Volver al resumen en español →',
        summary: 'Guía general del globo 3D gratuito, los 4 ángulos y preguntas frecuentes.',
      },
    ],
  },

  'pt-best-places': {
    lang: 'pt',
    htmlLang: 'pt-BR',
    aiLocale: 'pt-BR',
    kind: 'best-places',
    path: '/pt/melhores-cidades-astrologia/',
    title: 'Melhores cidades para morar segundo o mapa astral | MapYourStars',
    description:
      'Descubra grátis onde morar segundo o mapa astral e a astrocartografia. Ranqueie 291 cidades em Carreira, Amor, Finanças, Paz e Nômade com leitura IA.',
    breadcrumbHome: 'Início (Português BR)',
    breadcrumbCurrent: 'Melhores cidades para morar',
    kicker: 'ATLAS DE 291 CIDADES · 48 LINHAS PLANETÁRIAS · VSOP87',
    h1: 'Melhores cidades para morar segundo o mapa astral e a astrocartografia',
    lead: 'Saia dos palpites genéricos e compare 291 cidades do mundo com transparência. Veja seus escores em Carreira, Amor, Finanças, Paz e estilo nômade usando 48 linhas planetárias e gere sua análise IA em português, sem cadastro.',
    primaryCta: 'Calcular minhas melhores cidades abaixo',
    globeCtaLabel: 'Abrir globo 3D grátis',
    globeCtaHref: '/?intent=fresh-start',
    trustNote: 'Sem cadastro · Cálculo 100% no seu navegador · Sua data e hora nunca vão para servidores.',
    toolHeading: 'Calcule seu ranking de cidades e dossiê IA em português',
    toolIntro:
      'Informe seus dados de nascimento ou carregue um mapa astral de demonstração para ranquear as 5 cidades mais afinadas e gerar seu dossiê editorial de 3 horizontes em português.',
    pillarsHeading: 'Como usar a astrocartografia na escolha de uma cidade',
    pillars: [
      {
        title: 'Cinco dimensões transparentes (0–100)',
        body: 'Cada destino é pontuado em Carreira, Amor, Finanças, Paz e Nômade a partir das 48 linhas planetárias (12 corpos, incluindo Quíron e Nodo Norte) com curva suave de orbe até 350 km.',
      },
      {
        title: 'Meio do Céu (MC) vs. Fundo do Céu (IC)',
        body: 'Linhas de Sol ou Júpiter no Meio do Céu (MC) destacam vocação, autoridade e expansão profissional; Lua ou Vênus no Fundo do Céu (IC) privilegiam abrigo, descanso e pertencimento.',
      },
      {
        title: 'Linhas de alta pressão sem alarmismo',
        body: 'Quando Saturno, Marte ou Plutão passam perto de uma cidade desejada, indicamos a distância em quilômetros para você planejar estadias de teste com limites saudáveis.',
      },
      {
        title: 'Checagem de ±15 minutos no horário natal',
        body: 'Apenas 15 minutos de diferença no registro de nascimento movem as linhas de horizonte cerca de 330–400 km. Verifique a estabilidade da cidade antes de assinar um aluguel anual.',
      },
    ],
    offerTitle: 'Quer ir além do Top 3? Relatório PDF completo de 20 cidades',
    offerBody:
      'O globo 3D interativo, as 48 linhas planetárias e o ranking rápido são gratuitos. Se você está planejando morar fora ou trocar de cidade, o relatório PDF imprimível de 20 cidades (edição Personal) desbloqueia do #04 ao #20, auditoria de ±15 minutos e calendário de 12 meses por US$ 19 em pagamento único, sem assinatura.',
    offerCta: 'Ver exemplo de relatório (US$ 19 único)',
    disclaimer: PT_DISCLAIMER,
    faqHeading: 'Perguntas frequentes sobre onde morar pelo mapa astral',
    faqs: [
      {
        question: 'Como o MapYourStars ranqueia as melhores cidades para morar?',
        answer:
          'O motor VSOP87 calcula localmente suas 48 linhas planetárias e mede a distância esférica até cada uma das 291 cidades do atlas. Dentro do orbe de 350 km, cada planeta e ângulo (MC, IC, ASC, DSC) soma pesos transparentes em Carreira, Amor, Finanças, Paz e Nômade.',
      },
      {
        question: 'Quais linhas planetárias costumam ajudar quem busca crescimento profissional?',
        answer:
          'Sol no Meio do Céu (MC), Júpiter no MC ou Ascendente (ASC) e Mercúrio no MC costumam liderar em Carreira por estimularem visibilidade, contatos internacionais e clareza na comunicação.',
      },
      {
        question: 'E se eu não tiver certeza exata dos minutos em que nasci?',
        answer:
          'Como a Terra gira cerca de 1 grau a cada 4 minutos, 15 minutos deslocam as linhas em aproximadamente 330–400 km. Teste o início e o fim do intervalo provável para priorizar cidades estáveis.',
      },
      {
        question: 'Meus dados de nascimento ficam salvos quando gero a leitura IA?',
        answer:
          'Não. Data, hora e local de nascimento permanecem apenas no seu navegador. A leitura IA em português recebe somente nomes de cidades do atlas, distâncias e escores anônimos (zero PII).',
      },
      {
        question: 'Posso decidir minha mudança apenas pela astrocartografia?',
        answer:
          'Não. Use o mapa astral como bússola de reflexão simbólica e autoconhecimento, sempre combinando com custo de vida, visto, mercado de trabalho, clima e uma viagem de teste.',
      },
    ],
    relatedHeading: 'Continue explorando em português',
    relatedLinks: [
      {
        href: '/pt/astrocartografia-amor/',
        label: 'Astrocartografia do amor (Linha de Vênus) →',
        summary: 'Destaque suas linhas de Vênus, Lua e Descendente (DSC) para encontrar cidades de sintonia afetiva.',
      },
      {
        href: '/pt/comparar-cidades/',
        label: 'Comparar duas cidades lado a lado →',
        summary: 'Compare São Paulo vs Lisboa ou Lisboa vs Tóquio com o mesmo mapa astral.',
      },
      {
        href: '/pt/',
        label: 'Voltar para o início em português →',
        summary: 'Visão geral do globo 3D gratuito, os 4 ângulos e perguntas frequentes.',
      },
    ],
  },

  'es-love': {
    lang: 'es',
    htmlLang: 'es',
    aiLocale: 'es',
    kind: 'love',
    path: '/es/astrocartografia-amor/',
    title: 'Astrocartografía para el amor y Línea de Venus | MapYourStars',
    description:
      'Encuentra tu Línea de Venus, Luna y Descendente (DSC) gratis. Explora ciudades con mayor calidez y afinidad afectiva y lee tu análisis IA en español.',
    breadcrumbHome: 'Inicio (Español)',
    breadcrumbCurrent: 'Astrocartografía para el amor',
    kicker: 'LENTE DE AMOR Y AFINIDAD · VENUS / LUNA / DSC',
    h1: 'Astrocartografía para el amor: descubre tu línea de Venus, Luna y Descendente',
    lead: 'Explora los corredores geográficos donde el diálogo fluye con menos esfuerzo, la hospitalidad se siente cercana y los vínculos ganan calidez. Calcula tus ciudades con mayor puntaje en Amor y lee tu análisis IA en español sin registro.',
    primaryCta: 'Ver mis ciudades para el amor abajo',
    globeCtaLabel: 'Abrir lente de Amor en 3D',
    globeCtaHref: '/?lens=love',
    trustNote: 'Gratis y privado en tu navegador · Incluye Venus, Luna, Sol, Júpiter y cruces paran.',
    toolHeading: 'Buscador interactivo de línea de Venus y ciudades de afinidad',
    toolIntro:
      'Calcula tus 5 destinos líderes bajo la lente de Amor (priorizando Venus DSC, Luna DSC/IC, Sol DSC y Venus ASC) y solicita un dosier editorial IA enfocado en vínculos en español.',
    pillarsHeading: 'Más allá del cliché: cómo leer tus líneas del amor',
    pillars: [
      {
        title: 'Venus en Descendente (DSC) y Ascendente (ASC)',
        body: 'Venus en el Descendente (DSC) es la línea más buscada para romance, disfrute estético y reciprocidad cálida. En el Ascendente (ASC) suaviza las primeras impresiones y el encanto cotidiano.',
      },
      {
        title: 'Luna en Fondo del Cielo (IC) y Descendente (DSC)',
        body: 'Si buscas descanso emocional, conversaciones honestas y sensación de hogar compartido más que fuegos artificiales pasajeros, tus corredores lunares suelen ser reveladores.',
      },
      {
        title: 'Sol y Júpiter en Descendente (DSC)',
        body: 'Sol DSC atrae admiración mutua y vitalidad compartida; Júpiter DSC favorece encuentros generosos, viajes en pareja y personas que amplían tu horizonte.',
      },
      {
        title: 'Química intensa vs. calma sostenible',
        body: 'Marte o Plutón en el Descendente (DSC) generan magnetismo inmediato, pero piden límites muy claros. Nuestra tabla muestra las distancias reales para que distingas chispa de sosiego.',
      },
    ],
    offerTitle: '¿Planeas viajar o empezar una etapa en pareja? Dosier PDF completo',
    offerBody:
      'Explorar tu línea de Venus en el globo 3D y ver tu Top de ciudades de Amor es 100% gratuito. Si quieres el mapa completo de 20 ciudades ordenadas con tránsitos de 12 meses y chequeo horario de ±15 minutos, puedes elegir el informe PDF Personal por US$19 en pago único, sin suscripción.',
    offerCta: 'Ver informe de muestra (US$19 pago único)',
    disclaimer: ES_DISCLAIMER,
    faqHeading: 'Preguntas frecuentes sobre astrocartografía del amor',
    faqs: [
      {
        question: '¿La línea de Venus en Descendente (DSC) es siempre la mejor para el amor?',
        answer:
          'Venus DSC tiene el peso simbólico más alto en nuestra lente de Amor porque une el planeta del afecto con el ángulo de las relaciones. Sin embargo, Luna DSC, Luna IC, Sol DSC y Júpiter DSC también destacan según tu carta natal.',
      },
      {
        question: '¿Qué pasa si mi línea de Venus pasa por el océano y no por una ciudad grande?',
        answer:
          'Verifica dos capas: primero, las ciudades dentro del orbe completo de 350 km todavía reciben influencia de Venus; segundo, los cruces paran de latitud extienden una franja horizontal alrededor de todo ese paralelo.',
      },
      {
        question: '¿Cuál es la diferencia entre vivir en Venus DSC y Plutón DSC?',
        answer:
          'Venus DSC se asocia con amabilidad, disfrute estético y facilidad social. Plutón DSC suele sentirse mucho más intenso y transformador, acelerando conversaciones profundas que requieren límites claros.',
      },
      {
        question: '¿Puedo comparar mi carta con la de mi pareja?',
        answer:
          'Sí. Desde el globo 3D puedes activar el modo Together para superponer de 2 a 6 cartas natales, identificar planetas eco compartidos y crear enlaces privados por fragmento de URL (#sync=...).',
      },
      {
        question: '¿Es confidencial calcular mi carta para una lectura de amor?',
        answer:
          'Totalmente. Todo el cálculo astronómico se ejecuta en tu dispositivo sin crear cuenta ni almacenar tu fecha de nacimiento en ningún servidor.',
      },
    ],
    relatedHeading: 'Más herramientas en español',
    relatedLinks: [
      {
        href: '/es/donde-vivir-astrologia/',
        label: 'Dónde vivir según tu carta natal (291 ciudades) →',
        summary: 'Compara los 5 ejes completos (Carrera, Amor, Finanzas, Paz y Nómada) antes de elegir destino.',
      },
      {
        href: '/es/comparar-ciudades/',
        label: 'Comparar dos ciudades cara a cara →',
        summary: 'Enfrenta dos ciudades candidatas (como CDMX vs Madrid) y revisa la distancia exacta a tu línea de Venus.',
      },
      {
        href: '/es/',
        label: 'Volver al resumen en español →',
        summary: 'Accede al panorama completo de MapYourStars y al globo 3D interactivo.',
      },
    ],
  },

  'pt-love': {
    lang: 'pt',
    htmlLang: 'pt-BR',
    aiLocale: 'pt-BR',
    kind: 'love',
    path: '/pt/astrocartografia-amor/',
    title: 'Astrocartografia do amor e Linha de Vênus | MapYourStars',
    description:
      'Descubra grátis sua Linha de Vênus, Lua e Descendente (DSC) no mapa astral. Encontre cidades com maior afinidade afetiva e gere leitura IA em português.',
    breadcrumbHome: 'Início (Português BR)',
    breadcrumbCurrent: 'Astrocartografia do amor',
    kicker: 'LENTE DE AMOR E CONEXÃO · VÊNUS / LUA / DSC',
    h1: 'Astrocartografia do amor: encontre sua linha de Vênus, Lua e Descendente',
    lead: 'Descubra em quais cidades do mundo o diálogo flui com mais leveza, a hospitalidade acolhe rápido e o coração desacelera. Calcule agora seus principais destinos na lente do Amor e leia seu dossiê IA em português, grátis e sem cadastro.',
    primaryCta: 'Ver minhas cidades do amor abaixo',
    globeCtaLabel: 'Abrir lente de Amor em 3D',
    globeCtaHref: '/?lens=love',
    trustNote: 'Grátis e privado no seu navegador · Inclui Vênus, Lua, Sol, Júpiter e cruzamentos paran.',
    toolHeading: 'Calculadora da linha de Vênus e cidades para o amor',
    toolIntro:
      'Veja seu Top 5 de destinos na lente de Amor (destacando Vênus DSC, Lua DSC/IC, Sol DSC e Vênus ASC) e gere uma síntese editorial IA em português focada em relações e pertencimento.',
    pillarsHeading: 'Como ler suas linhas afetivas sem cair em clichês',
    pillars: [
      {
        title: 'Linha de Vênus no Descendente (DSC) e Ascendente (ASC)',
        body: 'Vênus no Descendente (DSC) é o corredor clássico de magnetismo afetivo, beleza cotidiana e troca equilibrada. No Ascendente (ASC), favorece carisma natural e acolhimento desde os primeiros dias.',
      },
      {
        title: 'Lua no Fundo do Céu (IC) e Descendente (DSC)',
        body: 'Se você busca segurança emocional, conversas sinceras e sensação de lar compartilhado mais do que intensidade passageira, as linhas lunares costumam ser as mais acolhedoras.',
      },
      {
        title: 'Sol e Júpiter no Descendente (DSC)',
        body: 'Sol DSC traz admiração mútua e vitalidade a dois; Júpiter DSC favorece encontros generosos, viagens inspiradoras e pessoas que ampliam seus horizontes.',
      },
      {
        title: 'Química intensa vs. paz no dia a dia',
        body: 'Marte ou Plutão no Descendente (DSC) despertam atração imediata, mas pedem limites muito bem conversados. Mostrar a distância real em quilômetros ajuda você a viajar de olhos abertos.',
      },
    ],
    offerTitle: 'Quer mapear 20 cidades para viagem ou nova fase a dois?',
    offerBody:
      'Explorar sua linha de Vênus no globo 3D e calcular seu Top de cidades para o Amor é grátis. Se desejar o dossiê completo de 20 cidades em PDF com trânsitos de 12 meses e checagem de ±15 minutos, a edição Personal custa US$ 19 em pagamento único, sem assinatura.',
    offerCta: 'Ver exemplo de relatório (US$ 19 único)',
    disclaimer: PT_DISCLAIMER,
    faqHeading: 'Perguntas frequentes sobre astrocartografia do amor',
    faqs: [
      {
        question: 'A linha de Vênus no Descendente (DSC) é sempre a melhor para o amor?',
        answer:
          'Vênus DSC tem o maior peso simbólico na lente de Amor por unir o planeta do afeto ao horizonte das parcerias. Ainda assim, Lua DSC, Lua IC, Sol DSC e Júpiter DSC podem ressoar ainda mais dependendo do seu momento.',
      },
      {
        question: 'E se a minha linha de Vênus passar no meio do oceano?',
        answer:
          'Confira dois recursos: cidades dentro de até 350 km ainda recebem peso real de Vênus no cálculo de orbe, e os cruzamentos paran criam faixas horizontais de latitude ao redor do globo.',
      },
      {
        question: 'Qual é a diferença entre Vênus DSC e Plutão DSC nos relacionamentos?',
        answer:
          'Vênus DSC valoriza leveza, prazer estético e reciprocidade espontânea. Plutão DSC traz profundidade transformadora e menos espaço para superficialidade, pedindo clareza de limites.',
      },
      {
        question: 'Posso sobrepor meu mapa astral com o do meu par?',
        answer:
          'Sim. No globo 3D você pode abrir o modo Together para comparar de 2 a 6 mapas ao mesmo tempo, ver planetas-eco compartilhados e enviar um convite privado por hash (#sync=...).',
      },
      {
        question: 'É seguro colocar meus dados de nascimento aqui?',
        answer:
          'Sim. Todo o cálculo roda localmente no seu navegador sem exigir cadastro nem gravar sua data de nascimento em banco de dados.',
      },
    ],
    relatedHeading: 'Mais ferramentas em português',
    relatedLinks: [
      {
        href: '/pt/melhores-cidades-astrologia/',
        label: 'Melhores cidades para morar segundo o mapa astral →',
        summary: 'Compare as 5 dimensões completas (Carreira, Amor, Finanças, Paz e Nômade) em 291 cidades.',
      },
      {
        href: '/pt/comparar-cidades/',
        label: 'Comparar duas cidades lado a lado →',
        summary: 'Coloque São Paulo vs Lisboa ou Lisboa vs Tóquio lado a lado e confira sua linha de Vênus.',
      },
      {
        href: '/pt/',
        label: 'Voltar para o início em português →',
        summary: 'Guia geral de astrocartografia em 3D, ângulos planetários e perguntas frequentes.',
      },
    ],
  },

  'es-compare': {
    lang: 'es',
    htmlLang: 'es',
    aiLocale: 'es',
    kind: 'compare',
    path: '/es/comparar-ciudades/',
    title: 'Comparar dos ciudades con astrocartografía gratis | MapYourStars',
    description:
      'Compara dos ciudades con tu carta natal gratis. Revisa distancias a tus 48 líneas planetarias y cuatro puntajes lado a lado (CDMX vs Madrid, Lisboa vs Tokio).',
    breadcrumbHome: 'Inicio (Español)',
    breadcrumbCurrent: 'Comparar dos ciudades',
    kicker: 'COMPARADOR CARA A CARA · 48 LÍNEAS · CERO REGISTRO',
    h1: 'Comparar dos ciudades con astrocartografía en un solo mapa',
    lead: '¿Dudas entre dos destinos para mudarte, estudiar o pasar una temporada? Compara dos ciudades con la misma carta natal, observa las distancias esféricas a tus líneas planetarias y contrasta Carrera, Estilo de vida, Conexiones y Estabilidad.',
    primaryCta: 'Comparar dos ciudades abajo',
    globeCtaLabel: 'Abrir mapa 3D completo',
    globeCtaHref: '/?intent=fresh-start',
    trustNote: 'Cálculo local en tu navegador · Comparaciones ilimitadas gratis · Sin cuenta.',
    toolHeading: 'Comparador interactivo de dos ciudades',
    toolIntro:
      'Elige uno de los pares populares (como Ciudad de México vs Madrid o Lisboa vs Tokio) o selecciona cualquier par entre 291 ciudades del mundo.',
    pillarsHeading: 'Cómo leer la comparación entre Ciudad A y Ciudad B',
    pillars: [
      {
        title: 'Mismo cielo natal, distinto horizonte',
        body: 'Ambas columnas utilizan exactamente tu mismo instante UTC de nacimiento. Lo que cambia es la distancia esférica de cada ciudad a tus líneas de MC, IC, ASC y DSC.',
      },
      {
        title: 'Base neutral de 45 puntos',
        body: 'Cada eje parte de 45/100. Una línea ejerce 100% de peso sobre el trazo exacto, 50% a 175 km y 0% a partir de 350 km; un empate significa cielo sereno sin exceso de fricción.',
      },
      {
        title: 'Cuatro lecturas prácticas',
        body: 'Carrera refleja impulso vocacional; Estilo de vida usa el eje de recursos (Finanzas); Conexiones muestra afinidad social (Amor); Estabilidad refleja calma cotidiana (Paz).',
      },
      {
        title: 'Contraste directo con lectura IA',
        body: 'Cuando quieras traducir los números a decisiones concretas de viaje o alquiler de prueba, genera al instante tu dosier editorial IA en español.',
      },
    ],
    offerTitle: '¿Necesitas comparar más de dos ciudades? Informe PDF de 20 ciudades',
    offerBody:
      'Comparar pares de ciudades es siempre gratuito. Si quieres clasificar automáticamente las 291 ciudades del atlas y llevar un informe PDF imprimible con tu Top 20, zonas de cautela y chequeo horario de ±15 minutos, la edición Personal cuesta US$19 en pago único, sin suscripción.',
    offerCta: 'Ver informe de muestra (US$19 pago único)',
    disclaimer: ES_DISCLAIMER,
    faqHeading: 'Preguntas frecuentes sobre el comparador de ciudades',
    faqs: [
      {
        question: '¿Cómo comparo dos ciudades con mi carta natal?',
        answer:
          'Ingresa tu fecha, hora local y lugar de nacimiento (o prueba primero la carta de ejemplo), selecciona Ciudad A y Ciudad B, y presiona Comparar ciudades. Puedes intercambiar el orden en un clic.',
      },
      {
        question: '¿Qué significan Carrera, Estilo de vida, Conexiones y Estabilidad?',
        answer:
          'Son cuatro lentes simbólicas del atlas: Carrera mide vocación y visibilidad; Estilo de vida usa el eje de recursos materiales; Conexiones usa el eje de Amor; Estabilidad usa el eje de Paz. No predicen salarios, alquileres ni seguridad.',
      },
      {
        question: '¿Cómo se calculan las distancias en kilómetros a cada planeta?',
        answer:
          'Cada cifra es la distancia esférica más corta desde el centro de la ciudad hasta la línea planetaria más cercana (ASC, DSC, MC o IC) en tu instante natal, no la distancia entre las dos ciudades.',
      },
      {
        question: '¿Por qué a veces dos ciudades empatan en 45 sobre 100?',
        answer:
          'Porque 45 es la línea base neutral cuando ninguna línea planetaria fuerte entra dentro del orbe de 350 km o cuando influencias opuestas se equilibran. Un empate no es una señal negativa.',
      },
      {
        question: '¿El comparador guarda mis datos o cobra por comparar pares?',
        answer:
          'No. Puedes comparar tantos pares como quieras gratis y tus datos natales permanecen exclusivamente en tu navegador.',
      },
    ],
    relatedHeading: 'Explora más herramientas en español',
    relatedLinks: [
      {
        href: '/es/donde-vivir-astrologia/',
        label: 'Ranking global de 291 ciudades para vivir →',
        summary: 'Descubre tus mejores destinos del mundo y genera un dosier editorial IA de 3 ciudades.',
      },
      {
        href: '/es/astrocartografia-amor/',
        label: 'Astrocartografía para el amor (Línea de Venus) →',
        summary: 'Explora tus corredores de Venus, Luna y Descendente (DSC) en detalle.',
      },
      {
        href: '/es/',
        label: 'Volver al inicio en español →',
        summary: 'Guía general de los 4 ángulos y acceso al globo 3D gratuito.',
      },
    ],
    pairPresets: [
      {
        id: 'cdmx-madrid',
        label: 'CDMX vs Madrid',
        cityAId: 'mexico-city',
        cityBId: 'madrid',
        note: 'Puente hispano clásico entre impulso creativo latinoamericano y base europea.',
      },
      {
        id: 'lisboa-tokio',
        label: 'Lisboa vs Tokio',
        cityAId: 'lisbon',
        cityBId: 'tokyo',
        note: 'Contraste atlántico vs. precisión del Pacífico en husos horarios opuestos.',
      },
      {
        id: 'ba-barcelona',
        label: 'Buenos Aires vs Barcelona',
        cityAId: 'buenos-aires',
        cityBId: 'barcelona',
        note: 'Dos capitales culturales mediterráneo-rioplatenses con horizontes muy distintos.',
      },
      {
        id: 'bogota-miami',
        label: 'Bogotá vs Miami',
        cityAId: 'bogota',
        cityBId: 'miami',
        note: 'Cruce andino frente al puente bilingüe del Atlántico norte.',
      },
    ],
  },

  'pt-compare': {
    lang: 'pt',
    htmlLang: 'pt-BR',
    aiLocale: 'pt-BR',
    kind: 'compare',
    path: '/pt/comparar-cidades/',
    title: 'Comparar duas cidades na astrocartografia grátis | MapYourStars',
    description:
      'Compare duas cidades no mesmo mapa astral grátis. Veja distâncias das 48 linhas planetárias e quatro escores lado a lado (São Paulo vs Lisboa, Lisboa vs Tóquio).',
    breadcrumbHome: 'Início (Português BR)',
    breadcrumbCurrent: 'Comparar duas cidades',
    kicker: 'COMPARADOR LADO A LADO · 48 LINHAS · SEM CADASTRO',
    h1: 'Comparar duas cidades na astrocartografia pelo mesmo mapa astral',
    lead: 'Em dúvida entre dois destinos para morar, trabalhar remoto ou passar uma temporada fora? Coloque duas cidades lado a lado no mesmo mapa astral e compare Carreira, Estilo de vida, Conexões, Estabilidade e distâncias em quilômetros.',
    primaryCta: 'Comparar duas cidades abaixo',
    globeCtaLabel: 'Abrir globo 3D completo',
    globeCtaHref: '/?intent=fresh-start',
    trustNote: 'Cálculo local no seu navegador · Comparações ilimitadas grátis · Sem cadastro.',
    toolHeading: 'Comparador interativo de duas cidades',
    toolIntro:
      'Comece por um par pronto (como São Paulo vs Lisboa ou Lisboa vs Tóquio) ou escolha quaisquer duas cidades entre 291 destinos do atlas.',
    pillarsHeading: 'Como interpretar a comparação entre Cidade A e Cidade B',
    pillars: [
      {
        title: 'Mesmo céu natal, dois horizontes',
        body: 'As duas colunas usam exatamente o mesmo instante UTC do seu nascimento. O que muda é a distância esférica de cada cidade até suas linhas de MC, IC, ASC e DSC.',
      },
      {
        title: 'Linha de base neutra em 45',
        body: 'Cada eixo começa em 45/100. Uma linha tem peso máximo exatamente sobre ela, metade a 175 km e zero a partir de 350 km — empatar significa um céu mais neutro e livre de excessos.',
      },
      {
        title: 'Quatro leituras objetivas',
        body: 'Carreira mede impulso profissional; Estilo de vida usa o eixo de recursos (Finanças); Conexões lê vínculos sociais (Amor); Estabilidade usa o eixo de calma cotidiana (Paz).',
      },
      {
        title: 'Dossiê IA em português no mesmo fluxo',
        body: 'Quer transformar os números em um roteiro prático de viagem-teste? Gere logo abaixo seu dossiê editorial IA em português sem enviar dados pessoais.',
      },
    ],
    offerTitle: 'Quer comparar o mundo inteiro de uma vez? Relatório PDF de 20 cidades',
    offerBody:
      'Comparar pares de cidades é sempre gratuito. Para ranquear todas as 291 cidades do atlas de uma só vez e baixar um relatório PDF pronto para imprimir com Top 20, zonas de cautela e auditoria de ±15 minutos, a edição Personal custa US$ 19 em pagamento único, sem assinatura.',
    offerCta: 'Ver exemplo de relatório (US$ 19 único)',
    disclaimer: PT_DISCLAIMER,
    faqHeading: 'Perguntas frequentes sobre o comparador de cidades',
    faqs: [
      {
        question: 'Como faço para comparar duas cidades pelo meu mapa astral?',
        answer:
          'Informe sua data, horário local e cidade de nascimento (ou clique para testar o mapa de demonstração), escolha Cidade A e Cidade B e clique em Comparar cidades. Você pode inverter a ordem com um clique.',
      },
      {
        question: 'O que significam Carreira, Estilo de vida, Conexões e Estabilidade?',
        answer:
          'São quatro lentes simbólicas do atlas: Carreira reflete trabalho e visibilidade; Estilo de vida usa o escore de Finanças; Conexões usa o escore de Amor; Estabilidade usa o escore de Paz. Não medem salários, aluguel nem segurança pública.',
      },
      {
        question: 'Como são calculadas as distâncias em quilômetros até cada planeta?',
        answer:
          'Cada valor mostra a menor distância esférica entre o centro da cidade e a linha planetária mais próxima (ASC, DSC, MC ou IC) no momento do seu nascimento, e não a distância entre as duas cidades.',
      },
      {
        question: 'Por que algumas pontuações ficam empatadas em 45 de 100?',
        answer:
          'Porque 45 é o ponto neutro quando nenhuma linha planetária entra com peso relevante dentro do orbe de 350 km ou quando efeitos positivos e desafiadores se equilibram. Não é um sinal negativo.',
      },
      {
        question: 'Preciso pagar ou criar conta para comparar vários pares de cidades?',
        answer:
          'Não. Comparações de duas cidades são ilimitadas e gratuitas, e seus dados de nascimento ficam somente no seu navegador.',
      },
    ],
    relatedHeading: 'Explore mais ferramentas em português',
    relatedLinks: [
      {
        href: '/pt/melhores-cidades-astrologia/',
        label: 'Melhores cidades para morar (291 destinos) →',
        summary: 'Ranqueie o atlas inteiro nas 5 dimensões e gere seu dossiê editorial IA em português.',
      },
      {
        href: '/pt/astrocartografia-amor/',
        label: 'Astrocartografia do amor (Linha de Vênus) →',
        summary: 'Veja onde passam suas linhas de Vênus, Lua e Descendente (DSC) pelo mundo.',
      },
      {
        href: '/pt/',
        label: 'Voltar para o início em português →',
        summary: 'Resumo geral do globo 3D grátis, quatro ângulos e perguntas frequentes.',
      },
    ],
    pairPresets: [
      {
        id: 'sp-lisboa',
        label: 'São Paulo vs Lisboa',
        cityAId: 'sao-paulo',
        cityBId: 'lisbon',
        note: 'O comparativo mais buscado por brasileiros planejando viver ou trabalhar na Europa.',
      },
      {
        id: 'lisboa-toquio',
        label: 'Lisboa vs Tóquio',
        cityAId: 'lisbon',
        cityBId: 'tokyo',
        note: 'Contraste entre ritmo atlântico e imersão no Pacífico em longitudes opostas.',
      },
      {
        id: 'rio-londres',
        label: 'Rio de Janeiro vs Londres',
        cityAId: 'rio-de-janeiro',
        cityBId: 'london',
        note: 'Luz costeira tropical diante da agenda financeira e cultural britânica.',
      },
      {
        id: 'sp-ny',
        label: 'São Paulo vs Nova York',
        cityAId: 'sao-paulo',
        cityBId: 'new-york',
        note: 'Duas metrópoles das Américas em fusos próximos e latitudes bem diferentes.',
      },
    ],
  },
};
