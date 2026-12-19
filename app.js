
// ==========================================
// CONEXIÓN CON SUPABASE
// ==========================================

const SUPABASE_URL = "https://rpbnjkqbylqaflgsizah.supabase.co";
const SUPABASE_KEY = "sb_publishable_cQcuJ76XMWF1hY3mBBCM9Q_pkP7HDT4";

const { createClient } = window.supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY);

// ==========================================
// ELEMENTOS Y ESTADO
// ==========================================

const workspace = document.querySelector("#workspace");
const title = document.querySelector("#workspace-title");
const content = document.querySelector("#workspace-content");

const authPanel = document.querySelector("#auth-panel");
const appArea = document.querySelector("#app-area");
const authForm = document.querySelector("#auth-form");
const authMessage = document.querySelector("#auth-message");
const authSubmit = document.querySelector("#auth-submit");

let usuario = null;
let modoAcceso = "login";
let ultimoCalculo = null;
let productoEditando = null;
let productosActuales = [];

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
        <h3>Agregar producto manualmente</h3>
        <p>¿Ya tenés definido el precio de venta? Agregalo directamente a tu catálogo.</p>

        <form id="producto-manual-form">
          <label>Nombre del producto</label>
          <input
            id="manual-nombre"
            type="text"
            placeholder="Ej. Mate personalizado"
            required
          >

          <label>Precio de venta ($)</label>
          <input
            id="manual-precio"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Ej. 850"
            required
          >

          <button type="submit" id="manual-guardar">
            Agregar producto
          </button>
        </form>
      </div>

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

// ==========================================
// AUTENTICACIÓN
// ==========================================

function mostrarMensaje(texto, error = false) {
  authMessage.textContent = texto;
  authMessage.classList.toggle("error", error);
}

function cambiarModo(modo) {
  modoAcceso = modo;

  const registro = modo === "register";

  document.querySelector("#show-login").classList.toggle("active", !registro);
  document.querySelector("#show-register").classList.toggle("active", registro);

  document.querySelector("#auth-title").textContent =
    registro ? "Creá tu cuenta" : "¡Qué bueno verte!";

  document.querySelector("#auth-subtitle").textContent =
    registro
      ? "Registrate para guardar tu información."
      : "Ingresá a tu espacio de trabajo.";

  authSubmit.textContent =
    registro ? "Crear mi cuenta" : "Iniciar sesión";

  document.querySelector("#forgot-password").hidden = registro;

  document.querySelector("#auth-password").autocomplete =
    registro ? "new-password" : "current-password";

  mostrarMensaje("");
}

document.querySelector("#show-login").addEventListener("click", () => {
  cambiarModo("login");
});

document.querySelector("#show-register").addEventListener("click", () => {
  cambiarModo("register");
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.querySelector("#auth-email").value.trim();
  const password = document.querySelector("#auth-password").value;

  authSubmit.disabled = true;
  authSubmit.textContent = "Un momento...";
  mostrarMensaje("");

  try {
    if (modoAcceso === "register") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname
        }
      });

      if (error) throw error;

      if (data.session) {
        mostrarMensaje("¡Cuenta creada! Entrando a Emprende...");
      } else {
        mostrarMensaje(
          "¡Cuenta creada! Revisá tu correo electrónico para confirmar el registro."
        );
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;
    }
  } catch (error) {
    mostrarMensaje(error.message || "No se pudo completar la operación.", true);
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent =
      modoAcceso === "register" ? "Crear mi cuenta" : "Iniciar sesión";
  }
});

// Recuperar contraseña

document.querySelector("#forgot-password").addEventListener("click", async () => {
  const email = document.querySelector("#auth-email").value.trim();

  if (!email) {
    mostrarMensaje("Primero ingresá tu correo electrónico.", true);
    return;
  }

  try {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });

    if (error) throw error;

    mostrarMensaje("Te enviamos un correo para recuperar tu contraseña.");
  } catch (error) {
    mostrarMensaje(error.message, true);
  }
});

// Cerrar sesión

document.querySelector("#logout").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("No se pudo cerrar la sesión: " + error.message);
  }
});

// Detectar sesiones

async function manejarSesion(session) {
  usuario = session?.user || null;

  if (usuario) {
    authPanel.hidden = true;
    appArea.hidden = false;
    document.querySelector("#logout").hidden = false;
    document.querySelector("#user-email").textContent = usuario.email || "";

    await cargarProductos();
  } else {
    authPanel.hidden = false;
    appArea.hidden = true;
    workspace.hidden = true;
    document.querySelector("#logout").hidden = true;
    document.querySelector("#user-email").textContent = "";

    productosActuales = [];
    usuario = null;
  }
}

supabaseClient.auth.onAuthStateChange((event, session) => {
  manejarSesion(session);
});

supabaseClient.auth.getSession().then(({ data, error }) => {
  if (error) {
    mostrarMensaje("No se pudo comprobar la sesión: " + error.message, true);
    return;
  }

  manejarSesion(data.session);
});

// ==========================================
// PRODUCTOS EN LA NUBE
// ==========================================

// Leer productos antiguos guardados en este navegador

function obtenerProductosLocales() {
  try {
    return JSON.parse(
      localStorage.getItem("emprende_productos") || "[]"
    );
  } catch {
    return [];
  }
}

// Importar productos antiguos a la cuenta, si corresponde

async function importarProductosLocales() {
  if (!usuario) return;

  const locales = obtenerProductosLocales();

  if (locales.length === 0) return;

  const { data: existentes, error: errorLectura } = await supabaseClient
    .from("productos")
    .select("id")
    .eq("user_id", usuario.id)
    .limit(1);

  if (errorLectura) {
    throw errorLectura;
  }

  if (existentes.length > 0) return;

  const confirmar = confirm(
    `Encontré ${locales.length} producto(s) guardado(s) anteriormente ` +
    `en este navegador.\n\n` +
    `¿Querés importarlos a tu cuenta de Emprende?`
  );

  if (!confirmar) return;

  const paraImportar = locales.map(p => ({
    user_id: usuario.id,
    nombre: p.nombre || "Producto sin nombre",
    materiales: Number(p.materiales ?? p.costo) || 0,
    mano: Number(p.mano) || 0,
    otros: Number(p.otros) || 0,
    recargo: Number(p.recargo) || 0,
    costo: Number(p.costo) || 0,
    precio: Number(p.precio) || 0,
    ganancia: Number(p.ganancia) || 0
  }));

  const { error } = await supabaseClient
    .from("productos")
    .insert(paraImportar);

  if (error) {
    throw error;
  }

  alert("¡Productos importados correctamente!");
}

// Cargar productos de la cuenta

async function cargarProductos(ofrecerImportacion = true) {
  if (!usuario) return;

  try {
    if (ofrecerImportacion) {
      await importarProductosLocales();
    }

    const { data, error } = await supabaseClient
      .from("productos")
      .select("*")
      .eq("user_id", usuario.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    productosActuales = data || [];
  } catch (error) {
    console.error(error);
    alert("No se pudieron cargar los productos: " + error.message);
    productosActuales = [];
  }
}

// ==========================================
// FUNCIONES GENERALES
// ==========================================

function escaparHTML(texto) {
  return String(texto).replace(/[&<>"']/g, caracter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[caracter]);
}

function abrirModulo(nombre) {
  if (!usuario) return;

  const modulo = modules[nombre];
  if (!modulo) return;

  title.textContent = modulo.title;
  content.innerHTML = modulo.body;
  workspace.hidden = false;

  if (nombre === "costos") iniciarCalculadora();

  if (nombre === "productos") {
    iniciarProductoManual();
    mostrarCatalogo();
  }

  workspace.scrollIntoView({ behavior: "smooth" });
}

document.querySelectorAll("[data-module]").forEach(button => {
  button.addEventListener("click", () => {
    abrirModulo(button.dataset.module);
  });
});

// ==========================================
// CALCULADORA
// ==========================================

function iniciarCalculadora() {
  const ids = ["producto", "materiales", "mano", "otros", "recargo"];

  const campos = Object.fromEntries(
    ids.map(id => [id, document.getElementById(id)])
  );

  const resultado = document.getElementById("resultado");
  const guardar = document.getElementById("guardar");

  ultimoCalculo = null;

  if (productoEditando !== null) {
    const p = productosActuales.find(
      producto => String(producto.id) === String(productoEditando)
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

  guardar.addEventListener("click", async () => {
    if (!ultimoCalculo || !usuario) return;

    guardar.disabled = true;
    guardar.textContent = "Guardando...";

    try {
      let error;

      if (productoEditando !== null) {
        const respuesta = await supabaseClient
          .from("productos")
          .update(ultimoCalculo)
          .eq("id", productoEditando)
          .eq("user_id", usuario.id);

        error = respuesta.error;
      } else {
        const respuesta = await supabaseClient
          .from("productos")
          .insert({
            ...ultimoCalculo,
            user_id: usuario.id
          });

        error = respuesta.error;
      }

      if (error) throw error;

      productoEditando = null;
      ultimoCalculo = null;

      await cargarProductos(false);

      guardar.textContent = "Producto guardado";
      resultado.textContent = "¡Los cambios se guardaron correctamente!";

      mostrarGuardados();
    } catch (error) {
      alert("No se pudo guardar el producto: " + error.message);
      guardar.disabled = false;
      guardar.textContent =
        productoEditando !== null ? "Guardar cambios" : "Guardar producto";
    }
  });

  mostrarGuardados();
}

// ==========================================
// PRODUCTOS GUARDADOS
// ==========================================

function mostrarGuardados() {
  const guardados = document.getElementById("guardados");
  if (!guardados) return;

  guardados.innerHTML = "<h3>Productos guardados</h3>" +
    productosActuales.map(p => `
      <p>
        ${escaparHTML(p.nombre)} —
        $${Number(p.precio).toFixed(2)}
      </p>
    `).join("");
}

// ==========================================
// AGREGAR PRODUCTO MANUALMENTE
// ==========================================

function iniciarProductoManual() {
  const formulario = document.getElementById("producto-manual-form");
  const boton = document.getElementById("manual-guardar");

  if (!formulario || !boton) return;

  formulario.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!usuario) return;

    const nombre = document.getElementById("manual-nombre").value.trim();
    const precio = Number(document.getElementById("manual-precio").value);

    if (!nombre || !Number.isFinite(precio) || precio <= 0) {
      alert("Ingresá un nombre y un precio válido.");
      return;
    }

    boton.disabled = true;
    boton.textContent = "Guardando...";

    try {
      const { error } = await supabaseClient
        .from("productos")
        .insert({
          user_id: usuario.id,
          nombre: nombre,
          materiales: 0,
          mano: 0,
          otros: 0,
          recargo: 0,
          costo: 0,
          precio: precio,
          ganancia: 0
        });

      if (error) throw error;

      formulario.reset();

      await cargarProductos(false);
      mostrarCatalogo();

      alert("¡Producto agregado correctamente!");
    } catch (error) {
      alert("No se pudo guardar el producto: " + error.message);
    } finally {
      boton.disabled = false;
      boton.textContent = "Agregar producto";
    }
  });
}

// ==========================================
// CATÁLOGO
// ==========================================

function mostrarCatalogo() {
  const catalogo = document.getElementById("catalogo");
  if (!catalogo) return;

  if (productosActuales.length === 0) {
    catalogo.textContent = "Todavía no tenés productos guardados.";
    return;
  }

  catalogo.innerHTML = productosActuales.map(p => `
    <div class="notice">
      <h3>${escaparHTML(p.nombre)}</h3>
      <p>Materiales: $${Number(p.materiales).toFixed(2)}</p>
      <p>Mano de obra: $${Number(p.mano).toFixed(2)}</p>
      <p>Otros gastos: $${Number(p.otros).toFixed(2)}</p>
      <p>Costo total: $${Number(p.costo).toFixed(2)}</p>
      <p>Recargo: ${Number(p.recargo).toFixed(2)}%</p>
      <p>Precio de venta: $${Number(p.precio).toFixed(2)}</p>
      <p>Ganancia: $${Number(p.ganancia).toFixed(2)}</p>

      <button data-editar="${escaparHTML(p.id)}">Editar</button>
      <button data-eliminar="${escaparHTML(p.id)}">Eliminar</button>
    </div>
  `).join("");

  catalogo.querySelectorAll("[data-editar]").forEach(button => {
    button.addEventListener("click", () => {
      productoEditando = button.dataset.editar;
      abrirModulo("costos");
    });
  });

  catalogo.querySelectorAll("[data-eliminar]").forEach(button => {
    button.addEventListener("click", async () => {
      const id = button.dataset.eliminar;

      const producto = productosActuales.find(
        p => String(p.id) === String(id)
      );

      if (!producto) return;

      const confirmar = confirm(
        `¿Seguro que querés eliminar "${producto.nombre}"?`
      );

      if (!confirmar) return;

      const { error } = await supabaseClient
        .from("productos")
        .delete()
        .eq("id", id)
        .eq("user_id", usuario.id);

      if (error) {
        alert("No se pudo eliminar: " + error.message);
        return;
      }

      await cargarProductos(false);
      mostrarCatalogo();
    });
  });
}

// ==========================================
// CERRAR HERRAMIENTA
// ==========================================

document.querySelector("#close-workspace").addEventListener("click", () => {
  workspace.hidden = true;
  productoEditando = null;
  ultimoCalculo = null;
});
