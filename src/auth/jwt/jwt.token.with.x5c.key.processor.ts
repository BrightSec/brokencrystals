import { Logger } from '@nestjs/common';
import { X509Certificate } from 'crypto';
import * as jose from 'jose';
import { JwtTokenProcessor as JwtTokenProcessor } from './jwt.token.processor';

export class JwtTokenWithX5CKeyProcessor extends JwtTokenProcessor {
  private readonly x5c: string[];

  constructor(
    private key: string,
    certificate: string
  ) {
    super(new Logger(JwtTokenWithX5CKeyProcessor.name));
    this.x5c = [new X509Certificate(certificate).raw.toString('base64')];
  }

  async validateToken(token: string): Promise<unknown> {
    this.log.debug('Call validateToken');
    const [header] = this.parse(token);

    const [leaf] = header.x5c;
    this.log.debug(`Taking the key from certificate ${leaf}`);
    const certificate = new X509Certificate(Buffer.from(leaf, 'base64'));
    return await jose.jwtVerify(token, certificate.publicKey);
  }

  async createToken(payload: jose.JWTPayload): Promise<string> {
    this.log.debug('Call createToken');
    const pkcs8 = await jose.importPKCS8(this.key, 'RS256');
    return new jose.SignJWT(payload)
      .setProtectedHeader({
        typ: 'JWT',
        alg: 'RS256',
        x5c: this.x5c
      })
      .sign(pkcs8);
  }
}
