// Not executed. Checked by `npm run test:types`.
import { default as Dizzy, DizzyProvider, FnWithReturn } from 'dizzy';

class Service {
    constructor(public port: number) {}
}

const dizzy = new Dizzy();
const provider: DizzyProvider = dizzy.register('port', 80).cached().withContext(null);
const direct: DizzyProvider = new Dizzy.DizzyProvider('key', 'value', dizzy);
const fn: FnWithReturn<number> = (port: number) => port;
const service: Service = dizzy.instance(Service);
const later: Promise<Service> = dizzy.instanceAsync(Service, ['port']);
const one: number = dizzy.call(fn);
const two: number = dizzy.call(fn, null, {});
const three: number = dizzy.call(fn, {});
const four: Promise<number> = dizzy.callAsync(async (port: number) => port, ['port']);

dizzy.registerBulk({ a: './a' }).fromModule('.').asFactory().cached();
dizzy.registerBulk(new Map([['b', 1]])).asValue();
dizzy.resolve('service').anything();

export { direct, four, later, one, provider, service, three, two };
