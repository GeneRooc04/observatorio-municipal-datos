// Genera el PDF con los resultados de un formulario. jsPDF se importa acá adentro
// para que solo se descargue cuando alguien pide el PDF.

const MARGEN = 18
const ANCHO_PAGINA = 210
const ALTO_PAGINA = 297
const ANCHO_UTIL = ANCHO_PAGINA - MARGEN * 2

// Colores del sistema de diseño (index.css / SurveyPage.css)
const NAVY = [31, 49, 64]
const GRIS = [95, 107, 117]

// Logo form-pdf.png (2226 × 414 px). La imagen trae margen blanco: el
// texto del logo empieza en ~8.5% del ancho y ocupa del ~38% al ~66% del alto.
// Con esas proporciones se alinea el texto al margen del reporte.
const LOGO_ANCHO = 100 // mm
const LOGO_ALTO = (LOGO_ANCHO * 414) / 2226
const LOGO_MARGEN_IZQ = 0.085
const LOGO_TEXTO_ARRIBA = 0.38
const LOGO_TEXTO_ABAJO = 0.66
const PISTA = [229, 233, 238]

// Resultados_<nombre del formulario>.pdf. Se respeta el nombre tal cual
// (mayúsculas, tildes, espacios); solo se quitan los caracteres que Windows
// no permite en nombres de archivo.
function nombreArchivo(titulo) {
  const nombre = titulo.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim()

  return `Resultados_${nombre || 'Formulario'}.pdf`
}

const PIXELES_LOGO = 1000

// Carga la imagen y la achica a PIXELES_LOGO de ancho: sin achicar, el PDF
// pesa varios MB por la imagen original.
async function cargarImagen(url) {
  if (typeof document === 'undefined') {
    return url
  }

  const imagen = new Image()
  imagen.src = url
  await imagen.decode()

  const canvas = document.createElement('canvas')
  canvas.width = PIXELES_LOGO
  canvas.height = Math.round((PIXELES_LOGO * imagen.naturalHeight) / imagen.naturalWidth)
  canvas.getContext('2d').drawImage(imagen, 0, 0, canvas.width, canvas.height)

  return canvas.toDataURL('image/png')
}

async function descargarResultadosPdf(formulario, { logo } = {}) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  let y = MARGEN

  function asegurarEspacio(alto) {
    if (y + alto > ALTO_PAGINA - MARGEN) {
      doc.addPage()
      y = MARGEN
    }
  }

  function escribir(texto, { tamano = 11, estilo = 'normal', color = NAVY, sangria = 0, espacio = 1.5 } = {}) {
    doc.setFont('helvetica', estilo)
    doc.setFontSize(tamano)
    doc.setTextColor(...color)

    const alturaLinea = tamano * 0.42
    const lineas = doc.splitTextToSize(String(texto), ANCHO_UTIL - sangria)

    for (const linea of lineas) {
      asegurarEspacio(alturaLinea)
      doc.text(linea, MARGEN + sangria, y + alturaLinea * 0.8)
      y += alturaLinea
    }

    y += espacio
  }

  // Encabezado: logo, con su texto alineado al margen izquierdo
  if (logo) {
    doc.addImage(
      await cargarImagen(logo),
      'PNG',
      MARGEN - LOGO_ANCHO * LOGO_MARGEN_IZQ,
      y - LOGO_ALTO * LOGO_TEXTO_ARRIBA,
      LOGO_ANCHO,
      LOGO_ALTO,
      undefined,
      'FAST',
    )
    y += LOGO_ALTO * (LOGO_TEXTO_ABAJO - LOGO_TEXTO_ARRIBA) + 12
  }

  escribir(formulario.titulo, { tamano: 13, estilo: 'bold', espacio: 2.5 })
  escribir(formulario.departamento, { tamano: 10, color: GRIS, espacio: 4 })

  doc.setDrawColor(...PISTA)
  doc.line(MARGEN, y, ANCHO_PAGINA - MARGEN, y)
  y += 6

  formulario.preguntas.forEach((pregunta, index) => {
    asegurarEspacio(20)
    escribir(`${index + 1}. ${pregunta.texto}`, { tamano: 12, estilo: 'bold', espacio: 1 })

    const total = pregunta.total_respuestas
    escribir(`${total} ${total === 1 ? 'respuesta' : 'respuestas'}`, { tamano: 9, color: GRIS, espacio: 3 })

    if (pregunta.tipo_respuesta === 'texto_libre') {
      if (pregunta.respuestas_texto.length === 0) {
        escribir('Todavía no hay respuestas.', { tamano: 10, color: GRIS, sangria: 4, espacio: 6 })
        return
      }

      pregunta.respuestas_texto.forEach((item) => {
        escribir(`• ${item.respuesta}`, { tamano: 10, sangria: 4, espacio: 2.5 })
      })

      y += 4
      return
    }

    pregunta.opciones.forEach((opcion) => {
      asegurarEspacio(11)
      escribir(opcion.texto, { tamano: 10, sangria: 4, espacio: 1 })

      const anchoBarra = ANCHO_UTIL - 4 - 30
      doc.setFillColor(...PISTA)
      doc.roundedRect(MARGEN + 4, y, anchoBarra, 3, 1.5, 1.5, 'F')
      if (opcion.porcentaje > 0) {
        doc.setFillColor(...NAVY)
        doc.roundedRect(MARGEN + 4, y, Math.max(3, (anchoBarra * opcion.porcentaje) / 100), 3, 1.5, 1.5, 'F')
      }

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(...GRIS)
      doc.text(`${opcion.total_respuestas} (${opcion.porcentaje}%)`, ANCHO_PAGINA - MARGEN, y + 2.6, { align: 'right' })
      y += 7
    })

    y += 4
  })

  // Número de página al pie
  const paginas = doc.getNumberOfPages()
  for (let pagina = 1; pagina <= paginas; pagina += 1) {
    doc.setPage(pagina)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...GRIS)
    doc.text(`Página ${pagina} de ${paginas}`, ANCHO_PAGINA - MARGEN, ALTO_PAGINA - 10, { align: 'right' })
  }

  doc.save(nombreArchivo(formulario.titulo))
}

export { descargarResultadosPdf }
