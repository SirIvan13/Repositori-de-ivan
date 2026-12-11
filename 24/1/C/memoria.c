/* Programa: memoria.c */
#include <stdio.h>
#include <stdlib.h>
int main(void) /*comienza el codigo ejecutable principal*/
{
 unsigned int i; /*declara la variable de tipo entero*/
 unsigned char * pc = (unsigned char *) &i;
 
 printf("Ingrese un numero entero: ");
 scanf ("%d", &i); 
 
 /*muestra los Bytes ocupados del dato tipo int que se halla en i*/
 
printf("Espacio ocupado por el dato tipo 'int' es de %d Bytes\n\n",sizeof(i));
 
 /*muestra la direccion en memoria de la variable i y su contenido*/
 printf("Posicion de memoria %p conteniendo el valor i = %d\n\n",&i,i); 
 
 /*muestra el contenido de la direccion y el de las tres siguentes en un byte*/
 
 printf("Resultados:\n");
 printf("Posicion de memoria %p conteniendo el valor 0x%02X\n",pc+0,pc[0]);
 printf("Posicion de memoria %p conteniendo el valor 0x%02X\n",pc+1,pc[1]); 
 printf("Posicion de memoria %p conteniendo el valor 0x%02X\n",pc+2,pc[2]);
 printf("Posicion de memoria %p conteniendo el valor 0x%02X\n",pc+3,pc[3]);
system(“pause”);
 
return 0; /*salida del programa exitosa*/
}