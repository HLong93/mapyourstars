import type { Translation } from '../seo/homeLocales';
import type { FaqEntry } from '../seo/routesManifest';

export interface HomeSubpageLink {
  href: string;
  badge: string;
  title: string;
  description: string;
}

export interface HomeCopy {
  title: string;
  description: string;
  headline: string;
  intro: string;
  atlas: string;
  sample: string;
  english: string;
  subpagesTitle?: string;
  subpagesIntro?: string;
  subpages?: HomeSubpageLink[];
  featuresTitle: string;
  features: { heading: string; body: string }[];
  stepsTitle: string;
  steps: string[];
  offerTitle: string;
  offer: string;
  delivery: string;
  report: string;
  disclaimer: string;
  faqTitle: string;
  faqs: FaqEntry[];
  privacy: string;
  terms: string;
}

export const localizedHomes = {
  es: {
    title: 'Mapa de astrocartografía gratis en 3D | MapYourStars',
    description: 'Calcula tu mapa de astrocartografía gratis en español. Explora 48 líneas planetarias en 3D, compara ciudades y lee tu dosier IA sin registro.',
    headline: '¿Cómo se vería tu carta natal desde otra ciudad?',
    intro: 'Vuelve al instante exacto en que naciste. Explora tus 48 líneas planetarias en el mundo y compara Ciudad de México, Madrid, Lisboa o Tokio directamente en tu navegador.',
    atlas: 'Abrir mi mapa 3D gratis',
    sample: 'Ver informe de muestra',
    english: 'Sin registro · Cálculo 100% en tu navegador · Comparador y lectura IA disponibles en español.',
    subpagesTitle: 'Herramientas de astrocartografía en español',
    subpagesIntro: 'Calcula al instante tus mejores ciudades para vivir, tus líneas de Venus para el amor o compara dos destinos cara a cara sin salir del español.',
    subpages: [
      {
        href: '/es/donde-vivir-astrologia/',
        badge: '291 CIUDADES · RANKING + IA',
        title: '¿Dónde vivir según tu carta natal?',
        description: 'Puntúa 291 destinos en Carrera, Amor, Finanzas, Paz y Nómada con tus 48 líneas planetarias y dosier editorial IA en español.',
      },
      {
        href: '/es/astrocartografia-amor/',
        badge: 'LÍNEA DE VENUS · LUNA · DSC',
        title: 'Astrocartografía para el amor',
        description: 'Identifica tus líneas de Venus, Luna y Descendente (DSC) para descubrir ciudades con mayor afinidad y calidez relacional.',
      },
      {
        href: '/es/comparar-ciudades/',
        badge: 'CARA A CARA · 48 LÍNEAS',
        title: 'Comparar dos ciudades',
        description: 'Compara Ciudad de México vs Madrid o Lisboa vs Tokio con tu misma carta natal, distancias en kilómetros y cuatro puntajes.',
      },
    ],
    featuresTitle: 'Cuatro ángulos para leer tus líneas planetarias',
    features: [
      { heading: 'MC · Medio Cielo', body: 'Marca dónde un astro culminaba en lo más alto al nacer. Una línea de Sol o Júpiter en el Medio Cielo (MC) se asocia con visibilidad profesional y vocación.' },
      { heading: 'IC · Fondo del Cielo', body: 'En el extremo opuesto al MC, el Fondo del Cielo (IC) habla de raíces y descanso. Cerca de una línea de Luna o Venus en IC, imagina una semana común sintiéndote en casa.' },
      { heading: 'ASC · Ascendente', body: 'Señala dónde el planeta salía por el horizonte este. A lo largo de una línea en el Ascendente (ASC) cambia el ritmo con que te presentas al entorno cada mañana.' },
      { heading: 'DSC · Descendente', body: 'Indica dónde el planeta se ponía por el oeste. Una línea de Venus en el Descendente (DSC) suele explorarse para vínculos, alianzas y hospitalidad cotidiana.' },
    ],
    stepsTitle: 'Cómo explorar tu mapa en tres pasos',
    steps: [
      'Ingresa tu fecha, hora local y lugar de nacimiento. El cálculo VSOP87 corre localmente en tu navegador sin crear cuenta.',
      'Prueba aquí mismo el comparador rápido en español o abre el globo 3D con tus 48 líneas planetarias (12 cuerpos, incluidos Quirón y Nodo Norte).',
      'Compara dos ciudades o genera tu lectura editorial IA gratuita en español antes de decidir si quieres el informe PDF de 20 ciudades.',
    ],
    offerTitle: 'Globo 3D gratis e informe PDF opcional de 20 ciudades',
    offer: 'El globo interactivo en 3D, las 48 líneas planetarias y el comparador de ciudades son gratuitos. El informe PDF completo de 20 ciudades (edición Personal) cuesta US$19 en pago único, sin suscripción. El capítulo de cumpleaños es opcional (+US$7); los impuestos aplicables se muestran al pagar.',
    delivery: 'Revisa primero la muestra gratuita. Tras confirmar el pago único, abre tu informe de 20 ciudades en el mismo navegador y guarda el PDF antes de borrar los datos.',
    report: 'Ver informe de muestra (US$19 pago único)',
    disclaimer: 'Solo para reflexión simbólica y exploración cultural; no constituye asesoramiento médico, legal, financiero ni predicción del futuro.',
    faqTitle: 'Preguntas frecuentes',
    faqs: [
      { question: '¿Qué muestra un mapa de astrocartografía?', answer: 'Muestra los lugares del mundo donde, en el instante de tu nacimiento, cada planeta se encontraba en el Ascendente (ASC), Descendente (DSC), Medio Cielo (MC) o Fondo del Cielo (IC).' },
      { question: '¿Tengo que convertir mi hora de nacimiento al huso del destino?', answer: 'No. Usa siempre la hora local y el lugar donde naciste. Cambiar la hora a mano a la del destino desplaza el cálculo de las líneas planetarias.' },
      { question: '¿Puedo calcular mi mapa si mi hora de nacimiento es aproximada?', answer: 'Una diferencia de 15 minutos puede mover las líneas unos 330 a 400 km. Prueba el inicio y el final de tu rango probable para distinguir qué ciudades se mantienen estables.' },
      { question: '¿Cambia mi signo solar si me mudo a otro país?', answer: 'No. Tus planetas conservan exactamente el mismo signo y grado natal. Lo que cambia en una carta relocalizada son el Ascendente, el Medio Cielo (MC) y las casas.' },
      { question: '¿En qué se diferencia la astrocartografía de una carta relocalizada?', answer: 'El mapa de astrocartografía traza 48 líneas planetarias sobre todo el planeta. La carta relocalizada analiza ángulos y casas de signo entero para una ciudad concreta, incluso lejos de una línea.' },
      { question: '¿Se guarda mi fecha de nacimiento en algún servidor?', answer: 'No. Toda la astronomía corre localmente en tu navegador, sin registro. Si solicitas la lectura IA opcional en español, solo se envían nombres de ciudades y puntajes anónimos, cero datos personales.' },
      { question: '¿La astrocartografía decide por mí si debo mudarme?', answer: 'No. Es una herramienta de reflexión simbólica y exploración cultural. Antes de mudarte, evalúa siempre costo de vida, empleo, visado, clima y tu red de apoyo.' },
      { question: '¿Hace falta pagar para usar el globo 3D y comparar ciudades?', answer: 'No. El globo 3D, las 48 líneas planetarias y las comparaciones son gratuitas. Solo si deseas profundizar en 20 ciudades ordenadas puedes elegir el informe PDF opcional de US$19 en pago único.' },
    ],
    privacy: 'Privacidad',
    terms: 'Condiciones y reembolsos',
  },
  de: {
    title: 'Kostenlose Astrokartografie: Ihre Weltkarte in 3D | MapYourStars',
    description: 'Erstellen Sie Ihre kostenlose Astrokartografie-Karte. Folgen Sie 48 Planetenlinien auf dem 3D-Globus und vergleichen Sie Aszendent, MC und Häuser für zwei Orte.',
    headline: 'Ihr Geburtshimmel von einem anderen Ort aus gesehen',
    intro: 'Wie sah der Himmel im Augenblick Ihrer Geburt über Lissabon aus, wie über Hamburg? Folgen Sie Ihren Planetenlinien rund um die Welt und vergleichen Sie beide Horizonte.',
    atlas: 'Kostenlose 3D-Karte öffnen',
    sample: 'Musterbericht ansehen',
    english: 'Der Atlas und die Berichte sind auf Englisch.',
    featuresTitle: 'Ein Moment, viele Horizonte',
    features: [
      { heading: 'Einer Linie folgen', body: 'Der Atlas zeigt 48 Linien für zwölf Himmelskörper und berechnete Punkte. Wählen Sie etwa die Venus aus, um zu sehen, wo sie bei Ihrer Geburt auf- oder unterging.' },
      { heading: 'Zwei Städte vergleichen', body: 'Der Geburtszeitpunkt bleibt gleich. Vergleichen Sie neben dem Zeichen auch die Gradzahl des Aszendenten. Sie kann sich ändern, selbst wenn das Zeichen gleich bleibt.' },
      { heading: 'Zwischen den Linien lesen', body: 'Verläuft keine Linie durch Ihre Wunschstadt? Schauen Sie im Relokationshoroskop nach dem Medium Coeli (MC). Bei Ganzzeichenhäusern liegt es nicht zwingend am Anfang des zehnten Hauses.' },
    ],
    stepsTitle: 'So erstellen Sie Ihre Karte',
    steps: [
      'Geben Sie Geburtsdatum, örtliche Geburtszeit und Geburtsort ein. Die Berechnung erfolgt in Ihrem Browser.',
      'Drehen Sie den Globus oder öffnen Sie die 2D-Karte. Wählen Sie eine Stadt, die Sie gut kennen.',
      'Suchen Sie eine zweite Stadt. Vergleichen Sie zuerst Aszendent und MC, anschließend die Häuserpositionen.',
    ],
    offerTitle: 'Ihr weltweiter Vergleich – Ausgabe Personal',
    offer: 'Die Karte ist kostenlos. Der vollständige Bericht kostet einmalig $19 USD, ohne Abo. Das optionale Geburtstagskapitel kostet zusätzlich 7 USD. Anfallende Steuern sehen Sie im Bestellvorgang.',
    delivery: 'Sehen Sie sich vor dem Kauf das englische Muster an. Öffnen Sie den freigeschalteten Bericht im selben Browser und speichern Sie das PDF, bevor Sie Browserdaten löschen.',
    report: 'Ausgabe Personal auf Englisch ansehen',
    disclaimer: 'Die astrologischen Deutungen dienen ausschließlich der Unterhaltung und Selbstreflexion. Sie sagen keine Ergebnisse voraus und ersetzen keine fachliche Beratung.',
    faqTitle: 'Häufige Fragen',
    faqs: [
      { question: 'Was zeigt eine Astrokartografie-Karte?', answer: 'Die Linien markieren Orte, an denen die Gestirne zum Zeitpunkt Ihrer Geburt am Aszendenten, Deszendenten, Medium Coeli oder Imum Coeli standen.' },
      { question: 'Muss ich die Geburtszeit in die Ortszeit des Ziels umrechnen?', answer: 'Nein. Geben Sie die am Geburtsort gültige Uhrzeit zusammen mit dem Geburtsort ein. Rechnen Sie die Zeit nicht ein zweites Mal um.' },
      { question: 'Wie wichtig ist eine genaue Geburtszeit?', answer: 'Schon wenige Minuten können bei einem Zeichenwechsel einen Unterschied machen. Ist die Uhrzeit geschätzt, behandeln Sie Winkel und Häuser als unsicher.' },
      { question: 'Ändert sich mein Sonnenzeichen durch einen Umzug?', answer: 'Nein. Die Tierkreispositionen der Planeten bleiben bei gleichem Geburtsmoment erhalten. Ihre Zuordnung zu den Häusern kann sich ändern.' },
      { question: 'Was unterscheidet die Karte von einem Relokationshoroskop?', answer: 'Auf der Weltkarte verfolgen Sie Planetenlinien über viele Orte hinweg. Das Relokationshoroskop zeigt die Häuser und Winkel für eine einzelne Stadt.' },
      { question: 'Wie werden Ganzzeichenhäuser eingeteilt?', answer: 'Das gesamte Zeichen des Aszendenten bildet das erste Haus. Jedes folgende Zeichen entspricht einem weiteren Haus.' },
      { question: 'Kann ich daraus ableiten, wo ich beruflich Erfolg habe?', answer: 'Nein. Die astrologische Deutung ist ein Denkanstoß zur Unterhaltung. Sie sagt weder Ihre berufliche Entwicklung voraus noch ersetzt sie die konkrete Umzugsplanung.' },
      { question: 'Ist der Atlas auch ohne Kauf nutzbar?', answer: 'Ja. Die interaktive Karte ist kostenlos. Der persönliche digitale Bericht ist optional. Anhand des englischen Musters können Sie vorab entscheiden, ob er zu Ihnen passt.' },
    ],
    privacy: 'Datenschutz (Englisch)',
    terms: 'Bedingungen und Erstattungen (Englisch)',
  },
  fr: {
    title: 'Astrocartographie gratuite : votre carte du ciel en 3D | MapYourStars',
    description: 'Tracez vos 48 lignes planétaires sur un globe en 3D. Comparez deux villes avant un voyage ou un déménagement, gratuitement et sans créer de compte.',
    headline: 'Y passer les vacances ou s’y installer ?',
    intro: 'Vous aimez flâner à Lisbonne. Aimeriez-vous aussi y vivre ? Sur votre carte d’astrocartographie, suivez les lignes des astres au moment de votre naissance et comparez Lisbonne à votre ville actuelle.',
    atlas: 'Ouvrir ma carte 3D gratuite',
    sample: 'Voir un exemple de rapport',
    english: 'Sans inscription. Le calcul se fait dans votre navigateur. La carte et les rapports sont en anglais.',
    featuresTitle: 'Quatre repères pour lire vos lignes planétaires',
    features: [
      { heading: 'MC · Milieu du ciel', body: 'Sur une ligne Soleil–MC, le Soleil culminait à votre naissance. Si vous envisagez une mutation, demandez-vous quelle place vous aimeriez prendre dans la nouvelle équipe.' },
      { heading: 'IC · Fond du ciel', body: 'À l’opposé du MC, le fond du ciel évoque le foyer. Près d’une ligne Lune–IC, imaginez un mardi soir ordinaire : de quoi auriez-vous besoin pour vous sentir chez vous ?' },
      { heading: 'ASC · Ascendant', body: 'L’astre se levait à l’est. Pour un premier voyage en solo, une ligne Mars–ASC invite à réfléchir à ce que vous aimeriez oser faire sans attendre les autres.' },
      { heading: 'DSC · Descendant', body: 'L’astre se couchait à l’ouest. Le long d’une ligne Vénus–DSC, pensez aux rencontres qui donnent du relief à un séjour, du voisin de palier au partenaire de danse.' },
    ],
    stepsTitle: 'Comparer deux villes sur le globe',
    steps: [
      'Indiquez votre date, votre heure locale et votre lieu de naissance. Gardez la même heure pour les deux villes.',
      'Sélectionnez l’un des 12 corps et points célestes. Repérez ses quatre lignes parmi les 48 tracées sur le globe.',
      'Commencez par une ville familière, puis cherchez votre destination. Comparez les lignes les plus proches et la position de l’ascendant dans chaque thème relocalisé.',
    ],
    offerTitle: 'La carte est gratuite, le rapport est facultatif',
    offer: 'L’édition Personal coûte 19 USD en un seul paiement, sans abonnement. Le chapitre anniversaire est proposé en option pour 7 USD de plus. Les taxes éventuelles sont indiquées au moment du paiement.',
    delivery: 'Consultez l’exemple en anglais avant votre achat. Le rapport se débloque dans le navigateur utilisé pour payer. Enregistrez le PDF avant d’en effacer les données.',
    report: 'Découvrir l’édition Personal en anglais',
    disclaimer: 'Ces interprétations astrologiques sont proposées à des fins de divertissement et de réflexion personnelle. Elles ne prédisent pas l’avenir et ne remplacent pas un avis professionnel.',
    faqTitle: 'Questions fréquentes',
    faqs: [
      { question: 'Qu’est-ce que l’astrocartographie ?', answer: 'Elle situe sur une carte les lieux où, à l’instant de votre naissance, un astre se levait, se couchait ou passait au méridien supérieur ou inférieur.' },
      { question: 'Faut-il créer un compte pour voir ma carte ?', answer: 'Non. Votre navigateur calcule la carte sur votre appareil, sans connexion à un compte. La date et l’heure de naissance ne figurent pas dans l’adresse de la page de calcul.' },
      { question: 'Et si mon heure de naissance est approximative ?', answer: 'Quelques minutes peuvent déplacer les lignes. Essayez deux horaires plausibles et distinguez ce qui reste stable de ce qui change.' },
      { question: 'Dois-je convertir l’heure de naissance à l’heure de Lisbonne ?', answer: 'Non. Saisissez l’heure de votre lieu de naissance, même si votre destination se trouve dans un autre fuseau horaire.' },
      { question: 'Comment lire une ville entre deux lignes ?', answer: 'Regardez la distance qui la sépare de chaque ligne, puis ouvrez son thème relocalisé pour examiner les angles et les maisons. Aucune ligne ne doit forcément traverser la ville.' },
      { question: 'Les lignes changent-elles si je déménage ?', answer: 'La carte natale reste la même. C’est votre point de vue qui change : les angles et les maisons du thème relocalisé dépendent du lieu choisi.' },
      { question: 'Une ligne peut-elle confirmer que je dois partir ?', answer: 'Non. Pour décider, comparez aussi le coût du logement, les possibilités de travail et les liens que vous avez sur place.' },
      { question: 'Puis-je utiliser la carte sans acheter le rapport ?', answer: 'Oui. Vous pouvez explorer le globe gratuitement et consulter un exemple en anglais avant de choisir une édition.' },
    ],
    privacy: 'Confidentialité (en anglais)',
    terms: 'Conditions et remboursements (en anglais)',
  },
  ja: {
    title: '無料のアストロカートグラフィー｜旅先と移住先を3D地球儀で比較 | MapYourStars',
    description: '生まれた瞬間の星の位置を、3D地球儀に48本のラインで表示。旅先や引っ越し先を、仕事・暮らし・出会いの視点から比べられます。登録不要で、計算はブラウザ内で完結します。',
    headline: '旅で好きになった街。ここで暮らすなら？',
    intro: '週末を過ごした京都と、今暮らす街。生まれた瞬間、二つの街からはどんな空が見えたのでしょう。アストロカートグラフィーの地図で、街の近くを通る星のラインをたどってみましょう。',
    atlas: '無料で3D星図を開く',
    sample: 'レポートの見本を見る',
    english: 'ログイン不要。計算はブラウザ内で行います。地図とレポートは英語です。',
    featuresTitle: '旅先や移住先を考える、4種類のライン',
    features: [
      { heading: 'MC｜仕事と社会での役割', body: '太陽のMCラインは、生まれた瞬間に太陽が一日のうちで最も高い位置にあった場所を結びます。転勤先では、どんな仕事を任されたいですか。' },
      { heading: 'IC｜家庭と心の居場所', body: 'MCの反対側にあるICは、家や心のよりどころを表します。月のICラインに近い街なら、観光を終えた後の、何でもない平日の夜を想像してみてください。' },
      { heading: 'ASC｜上昇点と新しい一歩', body: '東の地平線から星が昇っていた場所です。火星のASCラインを通る一人旅なら、誰かに誘われなくても挑戦してみたいことは何でしょう。' },
      { heading: 'DSC｜下降点と出会い', body: '西の地平線に星が沈んでいた場所です。金星のDSCラインを手がかりに、旅先でどんな人と、どんな時間を過ごしたいか思い描いてみましょう。' },
    ],
    stepsTitle: '地球儀で二つの街を比べるには',
    steps: [
      '生年月日、出生時刻、出生地を入力します。時刻は生まれた場所の現地時間のままでかまいません。',
      '12の天体や感受点から一つを選び、地球儀に描かれた48本のうち、対応する4本のラインを確認します。',
      'よく知っている街を見てから、気になる街へ。最寄りのラインと、各都市のリロケーションチャートの上昇点を比べてみましょう。',
    ],
    offerTitle: '地図は無料。詳しく読みたい方には買い切りのレポートも',
    offer: '個人版「Personal」は19米ドルの一括払いで、定期購入ではありません。誕生日の章は追加7米ドルで選べます。税金がかかる場合は決済画面に表示されます。',
    delivery: '購入前に英語の見本をご覧ください。支払いが確認されると、購入に使ったブラウザでレポートを開けます。ブラウザのデータを消去する前にPDFを保存してください。',
    report: '個人版の内容を英語で確認する',
    disclaimer: '占星術による解釈は、娯楽や自分自身を見つめ直すためのものです。将来の出来事を予測したり、専門家の助言に代わったりするものではありません。',
    faqTitle: 'よくある質問',
    faqs: [
      { question: 'アストロカートグラフィーとは何ですか？', answer: '生まれた瞬間に、ある星が昇ったり沈んだり、子午線を通過したりしていた場所を、世界地図上に線で示す占星術の手法です。' },
      { question: '出生データの入力に会員登録は必要ですか？', answer: 'いいえ。星図の計算は端末のブラウザ内で行います。計算ページのURLに生年月日や出生時刻が書き込まれることはありません。' },
      { question: '生まれた時刻がはっきりしない場合は？', answer: '数分の差でもラインの位置は変わります。分かる範囲で早めと遅めの時刻を試し、どこまで結果が変わるかを確かめてください。' },
      { question: '海外の街を調べるときは、時差の調整が必要ですか？', answer: 'いいえ。出生地と、そこで記録された出生時刻を使います。旅行先の現地時間に直す必要はありません。' },
      { question: '近くにラインがない街も見られますか？', answer: 'はい。その街のリロケーションチャートを開くと、上昇点や天体の入るハウスを確認できます。' },
      { question: '引っ越すと出生図も変わりますか？', answer: '出生図は変わりません。同じ瞬間の空を別の街から見直すと、地平線や子午線を基準にした角度やハウスが変わります。' },
      { question: 'ラインだけで移住先を決められますか？', answer: 'いいえ。実際に滞在して、家賃、通勤時間、身近に頼れる人がいるかどうかも確かめましょう。' },
      { question: 'レポートを買わずに地図だけ使えますか？', answer: 'はい。3D地球儀は無料で使えます。詳しいレポートが必要な場合は、英語の見本を読んでから選べます。' },
    ],
    privacy: 'プライバシーポリシー（英語）',
    terms: '利用規約・返金について（英語）',
  },
  pt: {
    title: 'Astrocartografia grátis: seu mapa astral em 3D | MapYourStars',
    description: 'Calcule sua astrocartografia grátis em português do Brasil. Explore 48 linhas planetárias em 3D, compare cidades e gere seu dossiê IA sem cadastro.',
    headline: 'E se o destino da sua viagem virasse a sua casa?',
    intro: 'Passar férias fora é uma coisa; morar lá o ano inteiro é outra. Com seu mapa astral de astrocartografia em 3D, compare São Paulo, Lisboa ou Tóquio pelas suas 48 linhas planetárias direto no navegador.',
    atlas: 'Abrir meu mapa 3D grátis',
    sample: 'Ver exemplo de relatório',
    english: 'Sem cadastro · Cálculo 100% no seu navegador · Comparador e leitura IA disponíveis em português.',
    subpagesTitle: 'Ferramentas de astrocartografia em português',
    subpagesIntro: 'Explore agora as melhores cidades segundo seu mapa astral, descubra sua linha de Vênus no amor ou compare dois destinos lado a lado.',
    subpages: [
      {
        href: '/pt/melhores-cidades-astrologia/',
        badge: '291 CIDADES · RANKING + IA',
        title: 'Melhores cidades para morar segundo o mapa astral',
        description: 'Ranqueie 291 destinos em Carreira, Amor, Finanças, Paz e Nômade com suas 48 linhas planetárias e leitura IA em português.',
      },
      {
        href: '/pt/astrocartografia-amor/',
        badge: 'LINHA DE VÊNUS · LUA · DSC',
        title: 'Astrocartografia do amor e linha de Vênus',
        description: 'Veja onde passam sua linha de Vênus, Lua e Descendente (DSC) para mapear cidades de conexão, acolhimento e sintonia.',
      },
      {
        href: '/pt/comparar-cidades/',
        badge: 'LADO A LADO · 48 LINHAS',
        title: 'Comparar duas cidades',
        description: 'Compare São Paulo vs Lisboa ou Lisboa vs Tóquio no mesmo mapa astral, com distâncias em quilômetros e quatro eixos.',
      },
    ],
    featuresTitle: 'Quatro ângulos para ler suas linhas planetárias',
    features: [
      { heading: 'MC · Meio do Céu', body: 'Na linha do Sol ou de Júpiter no Meio do Céu (MC), o astro atingia o ponto mais alto quando você nasceu — tradicionalmente ligada à carreira e visibilidade profissional.' },
      { heading: 'IC · Fundo do Céu', body: 'No oposto do MC, o Fundo do Céu (IC) fala de lar, raízes e descanso. Perto da linha da Lua no IC, imagine uma terça-feira comum em que você finalmente relaxa.' },
      { heading: 'ASC · Ascendente', body: 'Mostra onde o astro nascia no horizonte leste. Cidades perto de uma linha no Ascendente (ASC) costumam destacar como você chega, decide e se expressa no dia a dia.' },
      { heading: 'DSC · Descendente', body: 'Indica onde o astro se punha no oeste. A linha de Vênus no Descendente (DSC) é a referência clássica para encontros, parcerias e leveza nas relações.' },
    ],
    stepsTitle: 'Como explorar seu mapa em três passos',
    steps: [
      'Informe data, hora local e cidade onde você nasceu — sem converter para o fuso do destino. Tudo roda no seu navegador, sem cadastro.',
      'Use o comparador rápido logo abaixo em português ou abra o globo 3D com 48 linhas planetárias (12 corpos, incluindo Quíron e Nodo Norte).',
      'Compare cidades lado a lado ou gere sua análise IA grátis em português antes de decidir pelo relatório PDF completo de 20 cidades.',
    ],
    offerTitle: 'Globo 3D grátis e relatório PDF opcional de 20 cidades',
    offer: 'O globo 3D interativo, as 48 linhas planetárias e o comparador de cidades são grátis. O relatório PDF completo de 20 cidades (edição Personal) custa US$ 19 em pagamento único, sem assinatura. O capítulo de aniversário é opcional (+US$ 7) e impostos aplicáveis aparecem no checkout.',
    delivery: 'Confira o exemplo gratuito antes de escolher. Após confirmar o pagamento único em dólar, abra o relatório no mesmo navegador e baixe o PDF antes de limpar os dados.',
    report: 'Ver exemplo de relatório (US$ 19 único)',
    disclaimer: 'Apenas para reflexão simbólica e autoconhecimento; não substitui aconselhamento médico, jurídico, financeiro nem faz previsões garantidas.',
    faqTitle: 'Perguntas frequentes',
    faqs: [
      { question: 'O que é astrocartografia no mapa astral?', answer: 'É a técnica que projeta no mapa-múndi onde cada planeta estava nascendo (ASC), se pondo (DSC), no ponto mais alto (MC) ou no ponto mais baixo (IC) no instante em que você nasceu.' },
      { question: 'Preciso fazer cadastro ou enviar meu e-mail para calcular?', answer: 'Não. O cálculo astronômico roda 100% no seu navegador, no celular ou no computador, sem criar conta e sem colocar sua data de nascimento na URL.' },
      { question: 'E se eu só souber a hora aproximada do meu nascimento?', answer: 'Uma diferença de 15 minutos pode deslocar as linhas em cerca de 330 a 400 km. Teste o horário mais cedo e o mais tarde do intervalo provável para ver quais cidades permanecem estáveis.' },
      { question: 'Devo converter meu horário de nascimento para o fuso da cidade de destino?', answer: 'Não. Use sempre o horário local registrado na cidade onde você nasceu; o instante astronômico é o mesmo para qualquer destino do planeta.' },
      { question: 'O que fazer se nenhuma linha passar exatamente pela cidade escolhida?', answer: 'Confira a distância até as linhas mais próximas (o orbe atua até 350 km) e consulte o mapa de relocação para ver o Ascendente e as casas naquela cidade.' },
      { question: 'Meu signo solar muda se eu morar no exterior?', answer: 'Não. Todos os planetas mantêm exatamente o mesmo signo e grau do seu mapa astral natal. O que muda na relocação são os ângulos (ASC/MC) e a distribuição das casas.' },
      { question: 'A astrocartografia garante sucesso ou diz onde devo morar?', answer: 'Não. Trata-se de uma ferramenta de reflexão simbólica e autoconhecimento. Antes de mudar de país ou cidade, avalie visto, custo de vida, trabalho e sua rede de apoio.' },
      { question: 'Dá para usar o globo 3D e comparar cidades sem pagar nada?', answer: 'Sim. O globo 3D, as 48 linhas planetárias e o comparador de cidades são gratuitos. O relatório PDF de 20 cidades (US$ 19 em pagamento único) é totalmente opcional.' },
    ],
    privacy: 'Privacidade',
    terms: 'Termos e reembolsos',
  },
} satisfies Record<Translation, HomeCopy>;
