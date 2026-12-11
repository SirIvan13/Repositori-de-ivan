#include <stdio.h>
#include <stdlib.h>
int main(void)
{
 int i = 0x12345678;
unsigned char * pi = (unsigned char *) &i;
 if( pi[0] == 0x12 && pi[1] == 0x34 && pi[2] == 0x56 && pi[3] == 0x78 )
 
{
 printf("El ordenamiento es BIG ENDIAN\n");
}
 else if( pi[0] == 0x78 && pi[1] == 0x56 && pi[2] == 0x34 && pi[3] == 0x12 )
 {
printf("El ordenamiento es LITTLE ENDIAN\n");
 }
 else
 {
 printf("El ordenamiento es MIDDLE ENDIAN\n");
 }
 
system (“pause”); 
return 0; /*salida exitosa del programa*/
}