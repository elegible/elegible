// Las 6 preguntas del embudo de Procuraduría. La respuesta correcta es siempre la primera; la página las mezcla.
// Si cambias una pregunta o su orden, cambia también las áreas en la función embudo_guardar de Supabase.
export const PREGUNTAS = [
 {
  "t": "Un conocido te pide agilizar su trámite. ¿Qué es lo más adecuado?",
  "o": [
   "Explicarle que sigue el turno normal y declararte impedido si hay interés",
   "Explicarle con amabilidad que su trámite debe seguir el turno normal",
   "Remitirlo a la ventanilla de radicación para que haga el trámite allí",
   "Orientarlo sobre a quién acudir internamente para que avance más rápido"
  ],
  "e": "Es la opción más completa: respeta el turno de todos y, si tienes un interés en el asunto, te aparta de él."
 },
 {
  "t": "A una persona le niegan un medicamento y su salud corre un riesgo grave e inmediato. ¿Qué mecanismo es el más adecuado?",
  "o": [
   "Tutela con solicitud de medida provisional para proteger la salud ya",
   "Tutela para proteger el derecho fundamental a la salud del paciente",
   "Derecho de petición a la EPS para que reconsidere la negativa",
   "Acción de cumplimiento contra la EPS para que entregue el medicamento"
  ],
  "e": "Art. 86 de la Constitución y Decreto 2591 de 1991 (medidas provisionales)."
 },
 {
  "t": "Llega una queja anónima con fotos y documentos que muestran a un servidor cobrando por un trámite. ¿Qué procede?",
  "o": [
   "Iniciar la actuación, porque la queja trae medios de prueba suficientes",
   "Evaluar primero la seriedad de la queja antes de tomar cualquier decisión",
   "Verificar de oficio la información, sin abrir aún ninguna actuación",
   "Archivarla, porque la ley exige que toda queja esté firmada por alguien"
  ],
  "e": "La queja anónima no se descarta si aporta datos o pruebas suficientes para actuar. «Archivarla, porque la ley exige que toda queja esté firmada por alguien» es una creencia común, pero falsa."
 },
 {
  "t": "Una alcaldía recibe por escrito una petición que le corresponde resolver a una superintendencia. ¿Qué hace?",
  "o": [
   "La remite al competente en 5 días y le informa al peticionario",
   "La remite a la superintendencia, que es la autoridad competente",
   "Le informa al peticionario que la alcaldía no es competente",
   "La devuelve para que el ciudadano la radique ante la superintendencia"
  ],
  "e": "Ley 1755 de 2015, art. 21."
 },
 {
  "t": "Un servidor renunció hace un año y ahora se descubre una falta que cometió en el cargo. ¿Puede ser investigado?",
  "o": [
   "Sí, aunque esté retirado, mientras la acción disciplinaria no haya prescrito",
   "Sí, por la oficina de control interno de la entidad o por la Procuraduría",
   "Sí, pero solo si la falta que cometió está clasificada como grave",
   "No, porque al renunciar perdió la calidad de servidor público y quedó fuera del régimen"
  ],
  "e": "Los servidores son disciplinables aunque estén retirados; el límite es la prescripción. «Sí, pero solo si la falta que cometió está clasificada como grave» agrega una condición que la ley no exige."
 },
 {
  "t": "Una entidad debe proveer un cargo que no es de elección popular, ni de libre nombramiento y remoción, ni de trabajador oficial. ¿Cómo debe proveerlo?",
  "o": [
   "Por concurso de méritos, porque la regla general es la carrera",
   "Como un empleo de carrera administrativa de la entidad",
   "Con alguien que cumpla los requisitos del manual de funciones",
   "Por nombramiento del jefe de la entidad, según su criterio"
  ],
  "e": "Art. 125 de la Constitución."
 }
];
