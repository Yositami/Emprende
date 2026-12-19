const workspace = document.querySelector("#workspace");
const title = document.querySelector("#workspace-title");
const content = document.querySelector("#workspace-content");

let ultimoCalculo = null;
let productoEditando = null;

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

// Obtener productos guardados y adaptar los antiguos
function obtenerProductos() {
  const productos = JSON.parse(
    localStorage.getItem("emprende_productos") || "[]"
  );

  let huboCambios = false;

  productos.forEach((p, i) => {
    if (!p.id) {
      p.id = Date.now() + i;
      huboCambios = true;
    }

    // Adaptación de productos guardados con la versión anterior
    if (p.materiales === undefined) {
      p.materiales = Number(p.costo) || 0;
      p.mano = 0;
      p.otros = 0;
      p.recargo = p.costo > 0
        ? ((p.precio / p.costo) - 1) * 100
        : 0;

      huboCambios = true;
    }
  });

  if (huboCambios) {
    localStorage.setItem("emprende_productos", JSON.stringify(productos));
  }

  return productos;
}

function guardarProductos(productos) {
  localStorage.setItem("emprende_productos", JSON.stringify(productos));
}

// Evitar que un nombre ingresado se interprete como código HTML
function escaparHTML(texto) {
  return String(texto).replace(/[&<>"']/g, caracter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[caracter]);
}

// Abrir módulos
function abrirModulo(nombre) {
  const modulo = modules[nombre];

  title.textContent = modulo.title;
  content.innerHTML = modulo.body;
  workspace.hidden = false;

  if (nombre === "costos") iniciarCalculadora();
  if (nombre === "productos") mostrarCatalogo();

  workspace.scrollIntoView({ behavior: "smooth" });
}

document.querySelectorAll("[data-module]").forEach(button => {
  button.addEventListener("click", () => {
    abrirModulo(button.dataset.module);
  });
});

// Calculadora
function iniciarCalculadora() {
  const ids = ["producto", "materiales", "mano", "otros", "recargo"];

  const campos = Object.fromEntries(
    ids.map(id => [id, document.getElementById(id)])
  );

  const resultado = document.getElementById("resultado");
  const guardar = document.getElementById("guardar");
  const guardados = document.getElementById("guardados");

  ultimoCalculo = null;

  if (productoEditando !== null) {
    const p = obtenerProductos().find(
      producto => producto.id === productoEditando
    );

    if (p) {
      campos.producto.value = p.nombre;
      campos.materiales.value = p.materiales;
      campos.mano.value = p.mano;
      campos.otros.value = p.otros;
      campos.recargo.value = p.recargo;

      guardar.textContent = "Guardar cambios";
      resultado.textContent = "Estás editando un producto existente.";
    }
  }

  document.getElementById("calcular").addEventListener("click", () => {
    const valores = ids.slice(1).map(id => Number(campos[id].value));

    if (
      valores.some(v => !Number.isFinite(v) || v < 0) ||
      ids.slice(1).some(id => campos[id].value.trim() === "")
    ) {
      resultado.textContent = "Revisá los valores ingresados.";
      guardar.disabled = true;
      return;
    }

    const costo = valores[0] + valores[1] + valores[2];
    const precio = costo * (1 + valores[3] / 100);
    const ganancia = precio - costo;

    ultimoCalculo = {
      nombre: campos.producto.value.trim() || "Producto sin nombre",
      materiales: valores[0],
      mano: valores[1],
      otros: valores[2],
      recargo: valores[3],
      costo,
      precio,
      ganancia
    };

    resultado.innerHTML = `
      <h3>${escaparHTML(ultimoCalculo.nombre)}</h3>
      <p>Costo total: $${costo.toFixed(2)}</p>
      <p>Precio sugerido: $${precio.toFixed(2)}</p>
      <p>Ganancia: $${ganancia.toFixed(2)}</p>
    `;

    guardar.disabled = false;
  });

  guardar.addEventListener("click", () => {
    if (!ultimoCalculo) return;

    const productos = obtenerProductos();

    if (productoEditando !== null) {
      const indice = productos.findIndex(
        p => p.id === productoEditando
      );

      if (indice !== -1) {
        productos[indice] = {
          ...ultimoCalculo,
          id: productoEditando
        };
      }

      productoEditando = null;
      guardarProductos(productos);
      guardar.textContent = "Producto actualizado";
    } else {
      productos.push({
        ...ultimoCalculo,
        id: Date.now()
      });

      guardarProductos(productos);
      guardar.textContent = "Producto guardado";
    }

    guardar.disabled = true;
    ultimoCalculo = null;
    mostrarGuardados();
  });

  mostrarGuardados();
}

// Lista dentro de la calculadora
function mostrarGuardados() {
  const guardados = document.getElementById("guardados");
  if (!guardados) return;

  const productos = obtenerProductos();

  guardados.innerHTML = "<h3>Productos guardados</h3>" +
    productos.map(p => `
      <p>${escaparHTML(p.nombre)} — $${Number(p.precio).toFixed(2)}</p>
    `).join("");
}

// Mostrar catálogo
function mostrarCatalogo() {
  const catalogo = document.getElementById("catalogo");
  const productos = obtenerProductos();

  if (productos.length === 0) {
    catalogo.textContent = "Todavía no tenés productos guardados.";
    return;
  }

  catalogo.innerHTML = productos.map(p => `
    <div class="notice">
      <h3>${escaparHTML(p.nombre)}</h3>
      <p>Materiales: $${Number(p.materiales).toFixed(2)}</p>
      <p>Mano de obra: $${Number(p.mano).toFixed(2)}</p>
      <p>Otros gastos: $${Number(p.otros).toFixed(2)}</p>
      <p>Costo total: $${Number(p.costo).toFixed(2)}</p>
      <p>Recargo: ${Number(p.recargo).toFixed(2)}%</p>
      <p>Precio sugerido: $${Number(p.precio).toFixed(2)}</p>
      <p>Ganancia: $${Number(p.ganancia).toFixed(2)}</p>

      <button data-editar="${p.id}">Editar</button>
      <button data-eliminar="${p.id}">Eliminar</button>
    </div>
  `).join("");

  // Botones de edición
  catalogo.querySelectorAll("[data-editar]").forEach(button => {
    button.addEventListener("click", () => {
      productoEditando = Number(button.dataset.editar);
      abrirModulo("costos");
    });
  });

  // Botones de eliminación
  catalogo.querySelectorAll("[data-eliminar]").forEach(button => {
    button.addEventListener("click", () => {
      const id = Number(button.dataset.eliminar);

      const productos = obtenerProductos();
      const producto = productos.find(p => p.id === id);

      if (!producto) return;

      const confirmar = confirm(
        `¿Seguro que querés eliminar "${producto.nombre}"?`
      );

      if (confirmar) {
        guardarProductos(productos.filter(p => p.id !== id));
        mostrarCatalogo();
      }
    });
  });
}

// Cerrar herramienta
const cerrar = document.getElementById("close-workspace");

if (cerrar) {
  cerrar.addEventListener("click", () => {
    workspace.hidden = true;
  });
}
