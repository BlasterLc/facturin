const PROBLEMAS = [
  {
    titulo: "Digitar tarda y se equivoca",
    texto: "Un dígito mal puesto cambia el neto, el IVA y el total, y nadie lo nota hasta que algo no calza.",
    marca: "bg-sol",
  },
  {
    titulo: "Los lectores suben todo a la nube",
    texto: "Precios de costo y condiciones con tus proveedores terminan en servidores de terceros, sin que lo hayas decidido.",
    marca: "bg-hoja",
  },
  {
    titulo: "Nadie confía en lo que lee la máquina",
    texto: "Una lectura automática puede traer un producto o un monto mal leído, y no avisa cuando los números no cuadran.",
    marca: "bg-accent",
  },
] as const;

export function Problema() {
  return (
    <section
      id="problema"
      aria-labelledby="problema-titulo"
      className="contenedor flex flex-col gap-[clamp(40px,6vw,72px)] py-[clamp(64px,10vw,128px)]"
    >
      <div className="flex max-w-[760px] flex-col gap-4">
        <h2
          id="problema-titulo"
          className="m-0 font-display text-[clamp(2rem,4.6vw,3.25rem)] leading-[1.05] font-medium tracking-[-0.03em] text-balance"
        >
          Cada factura de un proveedor se digita a mano
        </h2>
        <p className="m-0 text-lg leading-[1.55] text-pretty text-ink2">
          Bebidas, abarrotes, lácteos: llegan todos los días y alguien tiene que pasarlos al computador. Las herramientas
          que lo automatizan traen sus propios problemas.
        </p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-[clamp(24px,4vw,48px)]">
        {PROBLEMAS.map((problema) => (
          <div key={problema.titulo} className="relative flex flex-col gap-3 border-t border-border-strong pt-6">
            <span aria-hidden="true" className={`absolute -top-[3px] left-0 h-[5px] w-10 rounded-full ${problema.marca}`} />
            <h3 className="m-0 text-xl leading-[1.3] font-medium tracking-[-0.005em]">{problema.titulo}</h3>
            <p className="m-0 text-base leading-[1.55] text-pretty text-ink2">{problema.texto}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
