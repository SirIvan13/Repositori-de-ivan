#include <stdio.h>
#include <stdlib.h>
int main(void)
{
float nroReal;
 
unsigned char *lowByteMem=(unsigned char*)&nroReal; 
int i, 
 tam=sizeof(float); /* tamaño de una variable float */
 printf("\nIngrese un numero real : ");
scanf("%f", &nroReal);
 printf("\nEl Numero real ocupa : %d Bytes\n\n", sizeof(float));
printf("\nSe ingreso : %f\n\n", nroReal);
printf( "El valor guardado en little endian es: ");
/* Muestra el contenido de los bytes almacenados */
i=0;
while (i <= tam-1)
{
printf("%02X ", lowByteMem[i]);
i = i + 1;
}
 
printf("\n\n\n");
system("pause");
return 0;
}