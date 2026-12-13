"""Álbum de capturas WebGL. Se incrustan las imágenes originales, sin retocar la escena."""

from pathlib import Path
from reportlab import rl_config
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

rl_config.useA85 = 0
folder = Path("docs/codex/elite-visual-03")
doc = Canvas(str(folder / "REVISION.pdf"), pagesize=(990, 744), pageCompression=1)
doc.setTitle("La esclusa de nácar · Maze Runner · Comparativa 02 / 03")
doc.setAuthor("Maze Runner · OmegaHub")


def caption(x, y, text, font="Helvetica", size=13, color="e9c482"):
    doc.setFont(font, size)
    doc.setFillColor(HexColor("#" + color))
    doc.drawString(x, y, text)


def page(file, title, context):
    num = doc.getPageNumber()
    doc.bookmarkPage(file)
    doc.addOutlineEntry(title, file)
    doc.setFillColor(HexColor("#0d1b25"))
    doc.rect(0, 0, 990, 744, fill=1, stroke=0)
    caption(
        28,
        711,
        "M A Z E   R U N N E R      /      E S T U D I O   D E   A R T E      +      W E B G L",
        size=10,
    )
    caption(28, 668, title, "Times-Roman", 29, "f6eee0")
    caption(908, 712, str(num).zfill(2) + " / 29", "Helvetica-Bold", 12)
    img = ImageReader(str(folder / file))
    w, h = img.getSize()
    scale = min(934 / w, 600 / h)
    doc.drawImage(img, (990 - w * scale) / 2, 352 - h * scale / 2, width=w * scale, height=h * scale)
    caption(28, 23, context, "Helvetica", 12, "b4cfce")
    caption(828, 23, file, "Helvetica-Bold", 11)
    doc.showPage()


page(
    "elite.jpg",
    "La esclusa de nácar  /  Élite 03",
    "Tercera persona al atardecer. Los diez pares siguientes comparten cámara, luz diurna y escala de mundo.",
)
subjects = [
    (
        "rostro",
        "Rostro",
        "Fíjate en las proporciones, el arco de las cejas, los párpados y el paso de luz a sombra en la nariz.",
    ),
    (
        "guerrero",
        "Guerrero",
        "Se mantienen el esqueleto de Quaternius y los clips del juego. En 03 cambia toda la superficie visible.",
    ),
    (
        "cabello",
        "Perfil y pelo",
        "Compara la línea de la frente, las patillas y la unión de la barba con la mandíbula.",
    ),
    ("armadura", "Armadura", "Revisa cómo se leen las placas y el metal grabado respecto a la tela."),
    ("espada", "Espada", "Velaria comparte las incrustaciones de nácar del arnés."),
    ("criatura", "Criatura", "El zorro de 02 y la Sierpe de 03 pertenecen a especies diferentes."),
    ("jefe", "Jefe", "Un testigo humano permite leer las dimensiones de Aster y Oruvia."),
    ("vegetacion", "Vegetación", "Compara la densidad del primer plano y la distribución a pie de columna."),
    (
        "arquitectura",
        "Arquitectura",
        "Observa cómo se separan los planos del acueducto y cómo la niebla afecta al fondo.",
    ),
    (
        "juego",
        "Tercera persona",
        "Comparación de la calzada y del guerrero con cámara de seguimiento, sin enemigos.",
    ),
]
for name, title, hint in subjects:
    for k, prefix in [("02", "Visual Lab 02"), ("03", "Élite 03")]:
        page(name + "-" + k + ".jpg", prefix + "  /  " + title, hint)
for file, title in [
    ("movil", "Perfil Móvil"),
    ("equilibrada", "Perfil Equilibrada"),
    ("dia", "Élite bajo luz diurna"),
    ("combate-1", "Contacto con la Sierpe"),
    ("combate-2", "Despertar de Oruvia"),
    ("combate-3", "Aviso de área"),
]:
    page(
        file + ".jpg",
        "Élite 03  /  " + title,
        "Canvas WebGL en Chromium con SwiftShader. Las escenas de combate usan calidad Equilibrada.",
    )
for file, title in [("vertical", "Controles en vertical"), ("horizontal", "Controles en horizontal")]:
    page(file + ".png", title, "Prueba táctil emulada en Chromium. Queda pendiente medir un teléfono físico.")
doc.save()
