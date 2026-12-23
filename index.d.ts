type FnWithReturn<T> = (...args: any[]) => T;
type FnWithReturnPromise<T> = (...args: any[]) => T | Promise<T>;
type FnConstructor<T> = new (...args: any[]) => T;

interface DizzyRegisterBulk {
    /* Limited to string because it's a property of an object */
    [key: string]: any;
}

declare class DizzyProvider {
    constructor(key: any, value: any, container: Dizzy);
    asFactory(...args: any[]): this;
    asFn(val: any): any;
    asFnAsync(val: Promise<any>): Promise<any>;
    asInstance(...args: any[]): this;
    asValue(): this;
    cached(newSetting?: boolean): this;
    fromContainer(): this;
    fromFn(): any;
    fromFnAsync(): Promise<any>;
    fromModule(baseDir?: string): this;
    fromValue(): this;
    provide(): any;
    provideAsync(): Promise<any>;
    resetCache(): void;
    resolve(): any;
    resolveAsync(): Promise<any>;
    withContext(context?: object | null): this;
}

declare class BulkProvider {
    addProvider(provider: DizzyProvider): void;
    asFactory(...args: any[]): this;
    asInstance(...args: any[]): this;
    asValue(): this;
    cached(newSetting?: boolean): this;
    chainMethod(methodName: string): (...args: any[]) => this;
    forEach(callback: (provider: DizzyProvider) => void): void;
    fromContainer(): this;
    fromModule(baseDir?: string): this;
    fromValue(): this;
    resolve(): this;
    withContext(context?: object | null): this;
}

declare class Dizzy {
    call<T>(callbackFn: FnWithReturn<T>, argsArray?: any[] | null, contextObj?: object | null): T;
    call<T>(callbackFn: FnWithReturn<T>, contextObj: object): T;
    callAsync<T>(callbackFn: FnWithReturnPromise<T>, argsArray?: any[] | null, contextObj?: object | null): Promise<T>;
    callAsync<T>(callbackFn: FnWithReturnPromise<T>, contextObj: object): Promise<T>;
    instance<T>(ClassFn: FnConstructor<T>, argsArray?: any[] | null): T;
    instanceAsync<T>(ClassFn: FnConstructor<T>, argsArray?: any[] | null): Promise<T>;
    isRegistered(key: any): boolean;
    list(): any[];
    register(key: any, value: any): DizzyProvider;
    registerBulk(mapping: DizzyRegisterBulk | Map<any, any>): BulkProvider;
    resolve(key: any): any;
    resolveAsync(key: any): Promise<any>;
}

declare namespace Dizzy {
    export {
        BulkProvider,
        Dizzy as default,
        DizzyProvider,
        DizzyRegisterBulk,
        FnConstructor,
        FnWithReturn,
        FnWithReturnPromise
    };
}

export = Dizzy;
