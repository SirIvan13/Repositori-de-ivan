class PCB:
    def __init__(self, identif: str, t_llegada: int, t_servicio: int, 
                 io_tipo: str = None, io_ciclo: int = 0, io_duracion: int = 0):
        self.identif = identif            
        self.t_llegada = t_llegada        
        self.t_servicio = t_servicio      
        
        # Configuración de E/S
        self.io_tipo = io_tipo            # "inicio" | "final" | None
        self.io_ciclo = io_ciclo          
        self.io_duracion = io_duracion    
        
        # Control de Estado Interno
        self.estado = 0                   # 0=Listo, 1=Bloqueado, 2=Terminado, 3=Texc
        self.cuenta_cpu = 0               
        self.cuenta_bloqueado = 0         
        self.io_disparada = False         

    def __repr__(self):
        estados = {0: "Listo", 1: "Bloqueado", 2: "Terminado", 3: "Texc"}
        return f"[{self.identif} | CPU:{self.cuenta_cpu}/{self.t_servicio} | Est:{estados[self.estado]}]"


class SimuladorRR:
    def __init__(self, procesos_iniciales, quantum=2):
        self.procesos_nuevos = procesos_iniciales
        self.cola_listos = []
        self.cola_bloqueados = []
        self.cpu_actual = None
        
        self.reloj_global = 0
        self.quantum_limite = quantum
        self.quantum_restante = quantum
        self.retardo_despacho = 1  # T=0 es Overtime obligatorio (OV)

    def simular_ciclo(self):
        coincidencias = []  

        # 1. Monitorear Arribos (Prioridad 1)
        for p in list(self.procesos_nuevos):
            if p.t_llegada == self.reloj_global:
                coincidencias.append((p, 1))
                self.procesos_nuevos.remove(p)

        # 2. Desbloqueo Pasivo / IRQ 14 (Prioridad 3)
        for p in list(self.cola_bloqueados):
            p.cuenta_bloqueado -= 1
            if p.cuenta_bloqueado == 0:
                self.cola_bloqueados.remove(p)
                coincidencias.append((p, 3))

        # Inserción ordenada por jerarquía en la Cola de Listos
        self._procesar_coincidencias(coincidencias)

        # 3. Núcleo de Ejecución / Overtime Síncrono
        print(f"T={self.reloj_global:02d} | ", end="")
        
        if self.retardo_despacho > 0:
            print("[OV] Cambio de Contexto / Carga de Proceso.")
            self.retardo_despacho -= 1
            
        elif self.cpu_actual is not None:
            proc = self.cpu_actual
            
            # CASO A: Interrupción ANTES de consumir CPU
            if proc.io_tipo == "inicio" and proc.cuenta_cpu == (proc.io_ciclo - 1) and not proc.io_disparada:
                print(f"[OV] [Trap Caso A] Proceso {proc.identif} se bloquea ANTES del ciclo {proc.io_ciclo}.")
                proc.estado = 1
                proc.cuenta_bloqueado = proc.io_duracion
                proc.io_disparada = True
                self.cola_bloqueados.append(proc)
                self.cpu_actual = None
                self.retardo_despacho = 0 
                
            else:
                # Ejecución de instrucción de usuario
                proc.cuenta_cpu += 1
                self.quantum_restante -= 1
                print(f"[{proc.identif}] Ejecuta ciclo de CPU (Acumulado: {proc.cuenta_cpu}/{proc.t_servicio})")
                
                # Control de Fin de Proceso
                if proc.cuenta_cpu == proc.t_servicio:
                    print(f"      --> [Terminado] Proceso {proc.identif} finalizó de forma completa.")
                    proc.estado = 2
                    self.cpu_actual = None
                    self.retardo_despacho = 1
                
                # CASO B: Interrupción DESPUÉS de consumir CPU (Corregido sin el 'not map')
                elif proc.io_tipo == "final" and proc.cuenta_cpu == proc.io_ciclo and not proc.io_disparada:
                    print(f"      --> [Trap Caso B] Proceso {proc.identif} finalizó ciclo {proc.io_ciclo}. Pasa a Bloqueado.")
                    proc.estado = 1
                    proc.cuenta_bloqueado = proc.io_duracion
                    proc.io_disparada = True
                    self.cola_bloqueados.append(proc)
                    self.cpu_actual = None
                    self.retardo_despacho = 1
                
                # Expiración de Quantum (IRQ 0 - Prioridad 2)
                elif self.quantum_restante == 0:
                    print(f"      --> [IRQ 0 / Texc] Expiró Quantum del Proceso {proc.identif}.")
                    self._procesar_coincidencias([(proc, 2)])
                    self.cpu_actual = None
                    self.retardo_despacho = 1
        else:
            print("[IDLE] CPU en reposo.")

        # 4. Asignación Síncrona Inmediata
        if self.cpu_actual is None and self.retardo_despacho == 0:
            if self.cola_listos:
                self.cpu_actual = self.cola_listos.pop(0)
                self.cpu_actual.estado = 0
                self.quantum_restante = self.quantum_limite
                print(f"      [Dispatcher] Se pre-carga Proceso {self.cpu_actual.identif} para el próximo ciclo.")

        self.reloj_global += 1

    def _procesar_coincidencias(self, solicitudes):
        if not solicitudes:
            return
        # Orden jerárquico del ciclo: 1:Nuevo, 2:Texc, 3:Bloqueado
        solicitudes.sort(key=lambda x: x[1])
        for proc, prio in solicitudes:
            proc.estado = 3 if prio == 2 else 0
            self.cola_listos.append(proc)


if __name__ == "__main__":
    procesos = [
        PCB(identif="A", t_llegada=0, t_servicio=3, io_tipo="inicio", io_ciclo=2, io_duracion=2),
        PCB(identif="B", t_llegada=0, t_servicio=3, io_tipo="final", io_ciclo=1, io_duracion=2),
        PCB(identif="C", t_llegada=4, t_servicio=3, io_tipo=None)
    ]

    simulador = SimuladorRR(procesos, quantum=2)

    for _ in range(15):
        simulador.simular_ciclo()