import type { RegistroDocumento } from "@facturin/core";
import { pasoInicial, pasoVigente } from "../../src/features/app/logica/postGuardado";

const registro = (tipoDocumento: string) => ({ documento: { tipoDocumento } }) as unknown as RegistroDocumento;

describe("pasoInicial", () => {
  it("factura -> resultado", () => expect(pasoInicial(registro("factura"))).toBe("resultado"));
  it("boleta -> cierre", () => expect(pasoInicial(registro("boleta"))).toBe("cierre"));
  it("otro -> cierre", () => expect(pasoInicial(registro("otro"))).toBe("cierre"));
  it("null -> resultado", () => expect(pasoInicial(null)).toBe("resultado"));
});

describe("pasoVigente", () => {
  it.each(["resultado", "recepcion", "pago"] as const)("registro no factura tardío en %s -> cierre", (paso) => {
    expect(pasoVigente(paso, registro("boleta"))).toBe("cierre");
    expect(pasoVigente(paso, registro("otro"))).toBe("cierre");
  });
  it("factura o sin registro mantiene el paso", () => {
    expect(pasoVigente("recepcion", registro("factura"))).toBe("recepcion");
    expect(pasoVigente("pago", null)).toBe("pago");
  });
  it("cierre se mantiene", () => expect(pasoVigente("cierre", registro("factura"))).toBe("cierre"));
});
