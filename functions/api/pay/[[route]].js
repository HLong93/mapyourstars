import {payment} from '../../../billing/payment.mjs'
export const onRequest=({request,env})=>payment(request,env)
