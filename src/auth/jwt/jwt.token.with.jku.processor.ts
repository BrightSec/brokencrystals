import { Logger } from '@nestjs/common';
import * as jose from 'jose';
import { HttpClientService } from '../../httpclient/httpclient.service';
import { JwtTokenProcessor as JwtTokenProcessor } from './jwt.token.processor';

export class JwtTokenWithJKUProcessor extends JwtTokenProcessor {
  static readonly #KID = 'sig-1645503536';

  constructor(
    private key: string,
    private httpClient: HttpClientService,
    private jkuUrl: string
  ) {
    super(new Logger(JwtTokenWithJKUProcessor.name));
  }

  async validateToken(token: string): Promise<unknown> {
    this.log.debug('Call validateToken');
    const [header, payload] = this.parse(token);

    const url = header.jku;
    this.log.debug(`Calling jwk url: ${url}`);
    const body = await this.httpClient.loadJSON<
      { keys?: jose.JWK[] } & jose.JWK
    >(url);
    const keys = Array.isArray(body.keys) ? body.keys : [body];
    const jwk = keys.find((k) => k.kid === header.kid) ?? keys[0];
    const keyLike = await jose.importJWK(jwk, header.alg);
    const verifyRes = await jose.jwtVerify(token, keyLike);
    if (verifyRes) {
      return payload;
    }
    throw new Error('Could not validate');
  }

  async createToken(payload: jose.JWTPayload): Promise<string> {
    this.log.debug('Call createToken');
    const pkcs8 = await jose.importPKCS8(this.key, 'RS256');
    return new jose.SignJWT(payload)
      .setProtectedHeader({
        typ: 'JWT',
        alg: 'RS256',
        kid: JwtTokenWithJKUProcessor.#KID,
        jku: this.jkuUrl
      })
      .sign(pkcs8);
  }
}
