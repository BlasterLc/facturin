import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
FUENTES = Path("/usr/share/fonts/truetype/liberation")
NOTA = "Documento ficticio para pruebas. Empresas, RUT y precios inventados."


def fuente(tamano, negrita=False, mono=False):
    familia = "LiberationMono" if mono else "LiberationSans"
    return ImageFont.truetype(str(FUENTES / f"{familia}-{'Bold' if negrita else 'Regular'}.ttf"), tamano)


def pesos(n):
    return f"{n:,}".replace(",", ".")


def rut_valido(rut):
    cuerpo, dv = rut.replace(".", "").split("-")
    suma = sum(int(d) * (2 + i % 6) for i, d in enumerate(reversed(cuerpo)))
    resto = 11 - suma % 11
    return dv == {11: "0", 10: "K"}.get(resto, str(resto))


def derecha(dibujo, x, y, texto, letra):
    dibujo.text((x - dibujo.textlength(texto, font=letra), y), texto, font=letra, fill="black")


def centro(dibujo, ancho, y, texto, letra, color="black"):
    dibujo.text(((ancho - dibujo.textlength(texto, font=letra)) / 2, y), texto, font=letra, fill=color)


def boleta(nombre, folio, fecha, items, total):
    emisor, rut = "COMERCIAL EJEMPLO LTDA", "12.345.678-5"
    assert rut_valido(rut)
    ancho = 720
    alto = 520 + 44 * len(items) + (50 if items else 0)
    imagen = Image.new("RGB", (ancho, alto), "white")
    d = ImageDraw.Draw(imagen)
    centro(d, ancho, 30, emisor, fuente(34, True, True))
    centro(d, ancho, 78, f"RUT: {rut}", fuente(28, mono=True))
    centro(d, ancho, 140, f"BOLETA ELECTRONICA No. {folio}", fuente(28, True, True))
    centro(d, ancho, 182, f"FECHA EMISION: {fecha}", fuente(28, mono=True))
    y = 250
    if items:
        d.line((40, y - 14, ancho - 40, y - 14), fill="black", width=2)
        d.text((40, y), "CANT", font=fuente(24, True, True), fill="black")
        d.text((130, y), "DESCRIPCION", font=fuente(24, True, True), fill="black")
        derecha(d, 540, y, "P.UNIT", fuente(24, True, True))
        derecha(d, ancho - 40, y, "TOTAL", fuente(24, True, True))
        y += 50
        for cantidad, descripcion, precio in items:
            d.text((60, y), str(cantidad), font=fuente(26, mono=True), fill="black")
            d.text((130, y), descripcion, font=fuente(26, mono=True), fill="black")
            derecha(d, 540, y, pesos(precio), fuente(26, mono=True))
            derecha(d, ancho - 40, y, pesos(cantidad * precio), fuente(26, mono=True))
            y += 44
    d.line((40, y + 6, ancho - 40, y + 6), fill="black", width=2)
    y += 30
    d.text((40, y), "TOTAL", font=fuente(40, True, True), fill="black")
    derecha(d, ancho - 40, y, f"$ {pesos(total)}", fuente(40, True, True))
    iva = round(total * 19 / 119)
    centro(d, ancho, y + 80, f"El IVA de esta boleta es $ {pesos(iva)}", fuente(28, mono=True))
    centro(d, ancho, alto - 50, NOTA, fuente(18), "#555555")
    imagen.save(AQUI / f"{nombre}.png")
    return {
        "emisor": emisor, "rutEmisor": rut.replace(".", ""), "folio": folio, "fecha": "-".join(reversed(fecha.split("/"))),
        "receptor": None, "neto": None, "iva": iva, "total": total,
        "items": [{"cantidad": c, "precioUnitario": p, "subtotal": c * p} for c, _, p in items],
    }


def factura(nombre, folio, fecha, items):
    emisor, rut = "Distribuidora Ejemplo Austral SpA", "87.654.321-4"
    receptor, rut_receptor = "Minimarket de Prueba", "23.456.789-6"
    assert rut_valido(rut) and rut_valido(rut_receptor)
    ancho, alto = 1000, 800
    imagen = Image.new("RGB", (ancho, alto), "white")
    d = ImageDraw.Draw(imagen)
    d.text((50, 40), emisor, font=fuente(32, True), fill="black")
    d.text((50, 88), "Distribución de abarrotes", font=fuente(22), fill="black")
    d.rectangle((640, 30, 950, 180), outline="black", width=3)
    for i, (texto, letra) in enumerate([(f"R.U.T.: {rut}", fuente(26, True)), ("FACTURA ELECTRONICA", fuente(24, True)), (f"N° {folio}", fuente(28, True))]):
        d.text((795 - d.textlength(texto, font=letra) / 2, 48 + 42 * i), texto, font=letra, fill="black")
    d.text((50, 200), f"Fecha emisión: {fecha}", font=fuente(24), fill="black")
    d.text((50, 236), f"Señor(es): {receptor}", font=fuente(24), fill="black")
    d.text((50, 272), f"RUT: {rut_receptor}", font=fuente(24), fill="black")
    d.rectangle((50, 330, 950, 376), fill="#e8e8e8", outline="black", width=2)
    letra = fuente(22, True)
    d.text((64, 340), "Código", font=letra, fill="black")
    d.text((190, 340), "Descripción", font=letra, fill="black")
    for x, titulo in [(620, "Cantidad"), (780, "Precio unit."), (936, "Subtotal")]:
        derecha(d, x, 340, titulo, letra)
    y = 392
    for codigo, descripcion, cantidad, precio in items:
        d.text((64, y), codigo, font=fuente(23), fill="black")
        d.text((190, y), descripcion, font=fuente(23), fill="black")
        for x, valor in [(620, cantidad), (780, precio), (936, cantidad * precio)]:
            derecha(d, x, y, pesos(valor), fuente(23))
        y += 44
    d.line((50, y + 6, 950, y + 6), fill="black", width=2)
    neto = sum(c * p for _, _, c, p in items)
    iva = round(neto * 0.19)
    for i, (titulo, valor) in enumerate([("NETO", neto), ("IVA 19%", iva), ("TOTAL", neto + iva)]):
        letra = fuente(28, titulo == "TOTAL")
        d.text((640, y + 40 + 44 * i), titulo, font=letra, fill="black")
        derecha(d, 936, y + 40 + 44 * i, f"$ {pesos(valor)}", letra)
    centro(d, ancho, alto - 44, NOTA, fuente(18), "#555555")
    imagen.save(AQUI / f"{nombre}.png")
    return {
        "emisor": emisor, "rutEmisor": rut.replace(".", ""), "folio": folio, "fecha": "-".join(reversed(fecha.split("/"))),
        "receptor": receptor, "neto": neto, "iva": iva, "total": neto + iva,
        "items": [{"codigo": c, "cantidad": n, "precioUnitario": p, "subtotal": n * p} for c, _, n, p in items],
    }


esperados = {
    "boleta-simple.png": boleta("boleta-simple", "100234", "18/11/2026", [], 12490),
    "boleta-detalle.png": boleta("boleta-detalle", "100235", "19/11/2026", [(2, "Pan amasado 1 kg", 2190), (1, "Queso fresco", 3990)], 8370),
    "factura-1.png": factura("factura-1", "4521", "05/11/2026", [
        ("00101", "Leche entera 1 L", 24, 790), ("00202", "Arroz grado 1, 1 kg", 10, 1150), ("00303", "Aceite vegetal 900 ml", 12, 1850),
    ]),
    "factura-2.png": factura("factura-2", "4588", "20/11/2026", [
        ("00101", "Leche entera 1 L", 24, 840), ("00202", "Arroz grado 1, 1 kg", 10, 1150), ("00303", "Aceite vegetal 900 ml", 12, 2010),
    ]),
}
(AQUI / "esperados.json").write_text(json.dumps(esperados, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
for nombre, e in esperados.items():
    print(nombre, e["total"], e["iva"], e["neto"])
