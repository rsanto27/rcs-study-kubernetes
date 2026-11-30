# Custom image based on the official nginx image (latest).
# Build for the kind cluster (amd64):
#   docker build --platform linux/amd64 -t nginx-study-app:v1 nginx-app/
FROM nginx:latest

# Replace the default site with our config that has the hardcoded endpoints.
COPY default.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
