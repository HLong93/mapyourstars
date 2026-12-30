import type { Translation } from '../seo/homeLocales';
import type { FaqEntry } from '../seo/routesManifest';

interface HomeCopy {
  title: string;
  description: string;
  headline: string;
  intro: string;
  atlas: string;
  sample: string;
  english: string;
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
    description: 'Crea tu mapa de astrocartografía gratis. Explora 48 líneas planetarias en un globo 3D y compara el ascendente, el medio cielo y las casas en distintas ciudades.',
    headline: '¿Cómo se vería tu cielo desde otra ciudad?',
    intro: 'Vuelve al instante en que naciste. Sigue tus líneas planetarias por el mundo y compara tu carta natal con la que verías desde Lisboa o Tokio.',
    atlas: 'Abrir mi mapa 3D gratis',
    sample: 'Ver un informe de muestra',
    english: 'El atlas y los informes están en inglés.',
    featuresTitle: 'Un instante, muchos horizontes',
    features: [
      { heading: 'Sigue una línea', body: 'El atlas traza 48 líneas para 12 cuerpos y puntos celestes. Elige Venus, por ejemplo, y busca dónde estaba saliendo o poniéndose cuando naciste.' },
      { heading: 'Compara dos ciudades', body: 'Elige otro lugar sin cambiar la hora natal. Compara el signo y el grado del ascendente: aunque el signo se repita, el grado puede ser distinto.' },
      { heading: 'Mira entre las líneas', body: 'Si tu destino queda lejos de una línea, abre la carta relocalizada. Localiza el medio cielo (MC) y después la casa 10. Con casas de signo entero no siempre coinciden.' },
    ],
    stepsTitle: 'Cómo crear tu mapa',
    steps: [
      'Introduce tu fecha, hora local y lugar de nacimiento. El cálculo se hace en tu navegador.',
      'Gira el globo o abre el mapa en 2D. Elige una ciudad que conozcas bien.',
      'Busca una segunda ciudad y compara el ascendente, el MC y las casas de ambas cartas.',
    ],
    offerTitle: 'Tu informe mundial Personal',
    offer: 'El mapa es gratuito. El informe completo cuesta $19 USD en un único pago, sin suscripción. El capítulo de cumpleaños es opcional y añade 7 USD. Los impuestos aplicables se indican al pagar.',
    delivery: 'Consulta la muestra en inglés antes de elegir. Una vez confirmado el pago, abre el informe en el mismo navegador y guarda el PDF antes de borrar los datos.',
    report: 'Ver la edición Personal en inglés',
    disclaimer: 'La astrología se ofrece solo para el entretenimiento y la reflexión personal. No predice resultados ni sustituye el asesoramiento profesional.',
    faqTitle: 'Preguntas frecuentes',
    faqs: [
      { question: '¿Qué muestra un mapa de astrocartografía?', answer: 'Señala los lugares donde, en el momento de tu nacimiento, cada astro estaba en el ascendente, el descendente, el medio cielo o el fondo del cielo.' },
      { question: '¿Tengo que convertir la hora al huso del destino?', answer: 'No. Usa la hora local y el lugar de nacimiento originales. Cambiar la hora a la del destino a mano puede desplazar el cálculo.' },
      { question: '¿Puedo calcular mi ascendente si no sé a qué hora nací?', answer: 'Sin una hora fiable, el ascendente y las casas son inciertos. No tomes una hora de ejemplo como un dato personal confirmado.' },
      { question: '¿Cambia mi signo solar si me mudo?', answer: 'No. Al mantener el instante de nacimiento se conservan las posiciones zodiacales de los planetas. Lo que puede cambiar es la casa que ocupan.' },
      { question: '¿En qué se diferencia el mapa de una carta relocalizada?', answer: 'El mapa permite seguir líneas planetarias por el mundo. La carta relocalizada muestra los ángulos y las casas de una ciudad concreta.' },
      { question: '¿Qué significa que las casas sean de signo entero?', answer: 'El signo que contiene el ascendente ocupa toda la primera casa. A partir de ahí, cada signo siguiente corresponde a una casa completa.' },
      { question: '¿La carta me dice si debo mudarme?', answer: 'No. Es una lectura astrológica para entretenerte y reflexionar. Valora por separado el trabajo, la vivienda y tu red de apoyo.' },
      { question: '¿Hace falta pagar para explorar el mapa?', answer: 'No. El mapa interactivo es gratuito. Si quieres un informe digital, consulta la muestra en inglés antes de elegir una edición.' },
    ],
    privacy: 'Privacidad (en inglés)',
    terms: 'Condiciones y reembolsos (en inglés)',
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
    title: 'Astrocartografia grátis: o seu mapa em 3D | MapYourStars',
    description: 'Explore 48 linhas planetárias no seu mapa de astrocartografia em 3D. Compare cidades para viajar ou morar, sem criar uma conta. O cálculo é feito no navegador.',
    headline: 'E se o destino das férias virasse a sua casa?',
    intro: 'Passar uma semana no Porto é uma coisa. Como seria morar lá o ano inteiro? No mapa de astrocartografia, compare o céu do Porto com o da sua cidade no instante em que você nasceu.',
    atlas: 'Abrir meu mapa 3D grátis',
    sample: 'Ver um exemplo de relatório',
    english: 'Não é preciso criar uma conta. O cálculo é feito no seu navegador. O mapa e os relatórios estão em inglês.',
    featuresTitle: 'Quatro linhas para pensar na próxima viagem ou mudança',
    features: [
      { heading: 'MC · Meio do Céu', body: 'Na linha do Sol no MC, o Sol atingia o ponto mais alto do seu percurso diário. Se você mudar de cidade a trabalho, pelo que gostaria de ser reconhecido na nova equipe?' },
      { heading: 'IC · Fundo do Céu', body: 'Do lado oposto ao MC, o IC representa a vida em casa. Perto da linha da Lua no IC, imagine uma terça-feira depois do trabalho. O que faria você se sentir em casa ali?' },
      { heading: 'ASC · Ascendente', body: 'Aqui o astro nascia no horizonte leste. Ao planejar uma viagem por conta própria perto da linha de Marte no ASC, pense no que gostaria de experimentar pela primeira vez.' },
      { heading: 'DSC · Descendente', body: 'Aqui o astro se punha no horizonte oeste. A linha de Vênus no DSC convida a pensar nos encontros que fazem uma viagem valer a pena, de uma conversa no café a uma nova amizade.' },
    ],
    stepsTitle: 'Como comparar duas cidades',
    steps: [
      'Informe a data, a hora local e a cidade onde você nasceu. Não converta a hora para o fuso do destino.',
      'Gire o globo e escolha um dos 12 corpos e pontos celestes. Localize as quatro linhas correspondentes entre as 48 do mapa.',
      'Comece por uma cidade conhecida e procure o destino da viagem. Compare as linhas mais próximas e o ascendente no mapa de relocação de cada cidade.',
    ],
    offerTitle: 'Mapa gratuito e relatório opcional',
    offer: 'A edição Personal custa US$ 19 em pagamento único, sem assinatura. O capítulo de aniversário é opcional e custa mais US$ 7. Os impostos aplicáveis aparecem na tela de pagamento.',
    delivery: 'Confira o exemplo em inglês antes de comprar. Após a confirmação do pagamento, abra o relatório no mesmo navegador e salve o PDF antes de apagar os dados de navegação.',
    report: 'Conhecer a edição Personal em inglês',
    disclaimer: 'As interpretações astrológicas servem para entretenimento e reflexão pessoal. Não preveem resultados nem substituem a orientação de um profissional.',
    faqTitle: 'Perguntas frequentes',
    faqs: [
      { question: 'O que é astrocartografia?', answer: 'É uma técnica astrológica que mostra onde cada astro nascia, se punha ou passava pelo meridiano superior ou inferior no momento do seu nascimento.' },
      { question: 'Preciso fazer login para calcular o mapa?', answer: 'Não. O cálculo é feito no navegador do seu dispositivo. A data e a hora de nascimento não aparecem no endereço da página de cálculo.' },
      { question: 'E se eu não souber a hora exata em que nasci?', answer: 'Alguns minutos já podem mudar a posição das linhas. Experimente os dois extremos do intervalo provável e confira quais linhas continuam perto da cidade.' },
      { question: 'Uso a hora do destino ou a da cidade onde nasci?', answer: 'Use a hora local registrada na cidade onde você nasceu. O momento do nascimento é o mesmo para todos os destinos.' },
      { question: 'E se nenhuma linha passar pela cidade?', answer: 'Veja a distância até as linhas mais próximas. Depois abra o mapa de relocação para consultar os ângulos e as casas naquela cidade.' },
      { question: 'Meu signo muda se eu me mudar de país?', answer: 'Não. Os planetas mantêm as posições no zodíaco. Os ângulos e as casas podem mudar porque o horizonte é outro.' },
      { question: 'O mapa indica a melhor cidade para morar?', answer: 'Não há garantia de que um lugar seja ideal. Antes de decidir, leve em conta também o custo de vida, o trabalho e a sua rede de apoio.' },
      { question: 'Dá para usar o globo sem comprar o relatório?', answer: 'Sim. A exploração do globo é gratuita. O relatório digital é opcional e há um exemplo em inglês para consultar antes da compra.' },
    ],
    privacy: 'Privacidade (em inglês)',
    terms: 'Termos e reembolsos (em inglês)',
  },
} satisfies Record<Translation, HomeCopy>;
