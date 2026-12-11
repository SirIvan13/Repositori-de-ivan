import math

# Definición de las funciones
def f1(x):
    return math.sqrt(3) / (2 * x + 2)

def f2(x):
    return math.sqrt(2 + 2/x)

def f3(x):
    if abs(x) < 1e-10:  # Verificar si x es cercano a cero
        return float('inf')
    return 2/x + 2/(x ** 2) if x != 0 else float('inf')

# Función para el método del punto fijo
def punto_fijo(func, x0, tol=1e-6, max_iter=1000):
    x_prev = x0
    for i in range(max_iter):
        x_next = func(x_prev)
        if abs(x_next - x_prev) < tol:
            return x_next, i
        x_prev = x_next
    return None, max_iter

# Punto inicial en el intervalo (1, 2)
x0 = 1.5

# Aplicar el método del punto fijo para las tres funciones
solucion_f1, iter_f1 = punto_fijo(f1, x0)
solucion_f2, iter_f2 = punto_fijo(f2, x0)
solucion_f3, iter_f3 = punto_fijo(f3, x0)

# Imprimir resultados
print("Solución para f1: {:.6f} en {} iteraciones".format(solucion_f1, iter_f1))
print("Solución para f2: {:.6f} en {} iteraciones".format(solucion_f2, iter_f2))

# Imprimir resultados para f3 solo si la solución no es None
if solucion_f3 is not None:
    print("Solución para f3: {:.6f} en {} iteraciones".format(solucion_f3, iter_f3))
else:
    print("El método del punto fijo no convergió para la función f3 dentro del número máximo de iteraciones.")