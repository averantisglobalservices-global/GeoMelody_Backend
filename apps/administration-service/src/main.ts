
import { NestFactory } from '@nestjs/core';
import { AdministrationServiceModule } from './administration-service.module';

async function bootstrap() {
  const app = await NestFactory.create(
    AdministrationServiceModule,
  );

  // CORS Configuration
  app.enableCors({
    origin: [
      'https://your-frontend-domain.com',
      'http://localhost:5173',
    ],
    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'Origin',
    ],
    credentials: true,
  });

  await app.listen(3002);

  console.log(
    'Administration Service running on http://localhost:3002',
  );
}

bootstrap();
