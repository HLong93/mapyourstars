import { googleGateway } from '../../analytics/gateway.mjs'
export const onRequest = ({request}) => googleGateway(request)
