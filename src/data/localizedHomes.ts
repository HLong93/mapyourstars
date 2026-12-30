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
} satisfies Record<Translation, HomeCopy>;
