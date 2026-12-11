from math import *


def evaluarFuncion(expr, val):
    x = val
    y = eval(expr)
    return y


def mTrapecio(ecuacion, lim_inf, lim_sup, n):
    h = (lim_sup-lim_inf)/n
    fxa=evaluarFuncion(ecuacion,lim_inf)
    fxb=evaluarFuncion(ecuacion,lim_sup)
    sfx = 0
    for k in range(1, n):
        eval_x=lim_inf+h*k
        fxeval=evaluarFuncion(ecuacion,eval_x)
        sfx = sfx+fxeval
    integral = (h/2)*(fxa+2*sfx+fxb)
    print(f'\n      METODO DEL TRAPECIO\n')
    print(f'  Nro. de franjas = {n}\n')
    print(f'        I = {"{0:.7f}".format(integral)}')
