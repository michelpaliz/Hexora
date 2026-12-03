import { describe,it,expect } from "vitest";
import { seasonMonths, withSeasonMonths, withMaintenanceService } from "../src/features/presupuestos/proposal-seasons";
import { proposalContentSchema } from "../src/features/presupuestos/template-contracts";
describe("proposal seasonal fields",()=>{
 it("preserves custom wording until an explicit month selection",()=>{expect(seasonMonths("Durante las vacaciones")).toBeNull();expect(seasonMonths("Junio, Jul, Agosto")).toEqual([6,7,8]);});
 it("keeps high/low months complementary and preserves unrelated data",()=>{
 const content=proposalContentSchema.parse({variables:{CLIENTE:"One",DIAS_TEMPORADA_ALTA:"Custom frequency"},sections:[{key:"s",items:["Custom work"]}],computedVariables:{TOTAL:{formula:"keep"}}});
 const result=withSeasonMonths(content,[9,6,6]);expect(result.variables.MESES_TEMPORADA_ALTA).toBe("Jun, Sep");expect(result.variables.MESES_TEMPORADA_BAJA).toBe("Ene, Feb, Mar, Abr, May, Jul, Ago, Oct, Nov, Dic");expect(result.sections).toEqual(content.sections);expect(result.computedVariables).toEqual(content.computedVariables);expect(result.variables.DIAS_TEMPORADA_ALTA).toBe("Custom frequency");
 });
 it("supports no high-season months without restoring defaults",()=>{const result=withSeasonMonths(proposalContentSchema.parse({}),[]);expect(seasonMonths(result.variables.MESES_TEMPORADA_ALTA)).toEqual([]);expect(String(result.variables.MESES_TEMPORADA_BAJA).split(", ")).toHaveLength(12);});
});

it("service selection updates only exact legacy default wording",()=>{
 const custom="Custom visits, never replace";
 const content=proposalContentSchema.parse({sections:[{key:"s",items:["En temporada baja la limpieza de la piscina se realizará [FRECUENCIA_TEMPORADA_BAJA].",custom]}]});
 const result=withMaintenanceService(content,"mantenimiento del jardín");
 expect(result.sections[0].items).toEqual(["Temporada baja ([MESES_TEMPORADA_BAJA]): [SERVICIO_MANTENIMIENTO], [FRECUENCIA_TEMPORADA_BAJA].",custom]);
});
