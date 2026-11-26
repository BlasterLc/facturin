import { MascotaDefs } from "../../../components/brand/Mascota";
import { Encabezado } from "./Encabezado";
import { Gestion } from "./Gestion";
import { Hero } from "./Hero";
import { LlamadoFinal } from "./LlamadoFinal";
import { Pie } from "./Pie";
import { Principios } from "./Principios";
import { Problema } from "./Problema";
import { Solucion } from "./Solucion";

export function Landing() {
  return (
    <div className="bg-canvas">
      <MascotaDefs />
      <Encabezado />
      <main>
        <Hero />
        <Principios />
        <Problema />
        <Solucion />
        <Gestion />
        <LlamadoFinal />
      </main>
      <Pie />
    </div>
  );
}
