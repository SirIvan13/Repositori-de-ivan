import numpy as np

def integracion_trapecio(x, y):
    """
    Calcula la integral usando la regla del trapecio para un tramo específico.
    
    :param x: Vector de los puntos en el eje x (debe tener solo dos puntos)
    :param y: Vector de los valores de la función en los puntos x
    :return: Valor de la integral aproximada usando el método del trapecio
    """
    if len(x) == 2 and len(y) == 2:
        h = x[1] - x[0]  # Ancho del tramo
        I = (h / 2) * (y[0] + y[1])  # Fórmula del trapecio
        return I
    else:
        raise ValueError("Los vectores x e y deben tener exactamente dos elementos para la regla del trapecio.")

def integracion_sim38(x, y):
    I = 0  # Valor acumulado de la integral

    if len(y) == len(x):  # Comparación de la longitud de los vectores 'x' y 'y'
        n = len(x) - 1  # cantidad de segmentos
        nres = n % 3  # segmentos residuales de la regla 3/8
        n38 = int((n - nres) / 3)  # cantidad de tramos para la integración por la regla 3/8
        I38 = 0  # Integral regla 3/8
        I13 = 0  # Integral regla 1/3
        I1 = 0  # Integral trapecio

        # Ciclo regla de Simpson 3/8
        for i in range(n38):
            a = x[3 * i]  # límite inferior del tramo de la regla 3/8
            b = x[3 * (i + 1)]  # límite superior del tramo de la regla 3/8
            y0 = y[3 * i]  # valor de la función en el punto 0 del subintervalo
            y1 = y[3 * i + 1]  # valor de la función en el punto 1 del subintervalo
            y2 = y[3 * i + 2]  # valor de la función en el punto 2 del subintervalo
            y3 = y[3 * i + 3]  # valor de la función en el punto 3 del subintervalo
            I38 += (b - a) * (y0 + 3 * y1 + 3 * y2 + y3) / 8  # fórmula de la regla de Simpson 3/8

        if nres == 1:  # Condicional para la regla del trapecio
            x1 = [x[-2], x[-1]]  # vector x del tramo sobrante
            y1 = [y[-2], y[-1]]  # vector y del tramo sobrante
            I1 = integracion_trapecio(x1, y1)  # integral de la regla del trapecio

        I = round(I38 + I13 + I1, 6)  # Total de la integral numérica

    else:
        print("'x' y 'y' deben ser del mismo tamaño")

    return I

# Ejemplo de uso:
x = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
y = [5, 5.5, 5.7, 5.9, 6.3, 6.5, 6.9, 8, 9, 12, 15]

resultado = integracion_sim38(x, y)
print(f"El valor aproximado de la integral es: {resultado}")
