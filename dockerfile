FROM nginx:alpine
COPY index.html style.css app.js favicon.svg /usr/share/nginx/html/
COPY default.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
