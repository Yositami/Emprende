
const workspace = document.querySelector("#workspace");
const title = document.querySelector("#workspace-title");
const content = document.querySelector("#workspace-content");

const modules = {
  costos: {
    title: "Calculadora de costos",
    body: `
      <div class="calculator">
        <label>Nombre del producto</label>
        <input id="producto" placeholder="Ej. Taza personalizada">

        <label>Materiales ($)</label>
        <input id="materiales" type="number" min="0" value="0">

        <label>Mano de obra ($)</label>
        <input id="mano" type="number" min="0" value="0">

        <label>Otros gastos ($)</label>
        <input id="otros" type="number" min="0" value="0">

        <label>Recargo (%)</label>
        <input id="recargo" type="number" min="0" value="50">

        <button id="calcular">Calcular precio</button>

        <div id="resultado" class="notice">
          Ingresá los costos para comenzar.
        </div>

        <button id="guardar" disabled>Guardar producto</button>
        <div id="guardados"></div>
      </div>
    `
  },
  productos: {
  title: "Productos",
  body: `
    <div class="notice">
      <h3>Mi catálogo de productos</h3>
      <div id="catalogo"></div>
    </div>
  `
},
  ventas: {
    title: "Ventas",
    body: `<div class="notice">Próximamente: registro de ventas.</div>`
  },
  pedidos: {
    title: "Pedidos",
    body: `<div class="notice">Próximamente: control de pedidos.</div>`
  }
};

let ultimoCalculo = null;

document.querySelectorAll("[data-module]").forEach((button) => {
  button.addEventListener("click", () => {
    const modulo = modules[button.dataset.module];
    title.textContent = modulo.title;
    content.innerHTML = modulo.body;
    workspace.hidden = false;

    if (button.dataset.module === "costos") {
  iniciarCalculadora();
}

if (button.dataset.module === "productos") {
  mostrarCatalogo();
}
    workspace.scrollIntoView({ behavior: "smooth" });
  });
});

function iniciarCalculadora() {
  const ids = ["producto", "materiales", "mano", "otros", "recargo"];
  const campos = Object.fromEntries(
    ids.map(id => [id, document.getElementById(id)])
  );

  const resultado = document.getElementById("resultado");
  const guardar = document.getElementById("guardar");
  const guardados = document.getElementById("guardados");

  document.getElementById("calcular").addEventListener("click", () => {
    const valores = ids.slice(1).map(id => Number(campos[id].value));

    if (valores.some(v => !Number.isFinite(v) || v < 0)) {
      resultado.textContent = "Revisá los valores ingresados.";
      guardar.disabled = true;
      return;
    }

    const costo = valores[0] + valores[1] + valores[2];
    const precio = costo * (1 + valores[3] / 100);
    const ganancia = precio - costo;

    ultimoCalculo = {
      nombre: campos.producto.value.trim() || "Producto sin nombre",
      costo,
      precio,
      ganancia
    };

    resultado.innerHTML = `
      <h3>${ultimoCalculo.nombre}</h3>
      <p>Costo total: $${costo.toFixed(2)}</p>
      <p>Precio sugerido: $${precio.toFixed(2)}</p>
      <p>Ganancia: $${ganancia.toFixed(2)}</p>
    `;

    guardar.disabled = false;
  });

  guardar.addEventListener("click", () => {
    if (!ultimoCalculo) return;

    const productos = JSON.parse(
      localStorage.getItem("emprende_productos") || "[]"
    );

    productos.push(ultimoCalculo);
    localStorage.setItem("emprende_productos", JSON.stringify(productos));

    mostrarGuardados();
    guardar.textContent = "Producto guardado";
  });

  function mostrarGuardados() {
    const productos = JSON.parse(
      localStorage.getItem("emprende_productos") || "[]"
    );

    guardados.innerHTML = "<h3>Productos guardados</h3>" +
      productos.map(p =>
        `<p>${p.nombre} — $${p.precio.toFixed(2)}</p>`
      ).join("");
  }

  mostrarGuardados();
}
function mostrarCatalogo() {
  const catalogo = document.getElementById("catalogo");
  const productos = JSON.parse(
    localStorage.getItem("emprende_productos") || "[]"
  );

  if (productos.length === 0) {
    catalogo.textContent = "Todavía no tenés productos guardados.";
    return;
  }

  catalogo.innerHTML = productos.map((p, i) => `
    <div class="notice">
      <h3>${p.nombre}</h3>
      <p>Costo: $${p.costo.toFixed(2)}</p>
      <p>Precio sugerido: $${p.precio.toFixed(2)}</p>
      <p>Ganancia: $${p.ganancia.toFixed(2)}</p>
    </div>
  `).join("");
}
document.getElementById("close-workspace").addEventListener("click", () => {
  workspace.hidden = true;
});
