import numpy as np

def trapezoidal_rule(func, a, b, n):
    """
    Calcula la integral definida de una función `func` en el intervalo [a, b]
    usando el método del trapecio con `n` subintervalos.
    
    :param func: función a integrar
    :param a: límite inferior de la integral
    :param b: límite superior de la integral
    :param n: número de subintervalos
    :return: aproximación de la integral
    """
    # Tamaño de cada subintervalo
    h = (b - a) / n
    
    # Calcular la suma de los extremos y los puntos intermedios
    x = np.linspace(a, b, n + 1)
    y = func(x)
    
    # Aplicar la fórmula del método del trapecio
    integral = (h / 2) * (y[0] + 2 * np.sum(y[1:-1]) + y[-1])
    
    return integral

# Ejemplo de uso:
# Definir la función a integrar
def f(x):
    return np.sin(x)

# Llamar a la función con los parámetros deseados
a = 0  # Límite inferior
b = 0.8  # Límite superior
n = 10  # Número de subintervalos

resultado = trapezoidal_rule(f, a, b, n)
print(f"La aproximación de la integral es: {resultado}")