import { createApp } from './app.js';

const isDev = process.env.NODE_ENV !== 'production';
const serverPort = isDev
	? (process.env.VITE_SERVER_DEV_PORT ?? 8080)
	: (process.env.VITE_SERVER_PROD_PORT ?? 8081);

createApp().listen(serverPort, () => {
	console.log(`Server is running on http://localhost:${serverPort}`);
});
