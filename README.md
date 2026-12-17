# LinkSnap – DevOps Semester Project

Stack: Node.js/Express + PostgreSQL | Git/GitHub | Docker | Kubernetes (minikube) | Terraform + Ansible (AWS EC2)
| GitHub Actions | Playwright | Prometheus + Grafana | SonarQube + Trivy

## Step 1 – VCS
git init && git add . && git commit -m "Initial commit"
git branch -M main && git checkout -b dev && git checkout main
# create empty repo on GitHub, then:
git remote add origin https://github.com/<you>/urlshort.git && git push -u origin main

## Step 2 – Docker (local)
docker compose up -d --build
# app: http://localhost:3000  prometheus: :9090  grafana: :3001 (admin/admin)

## Step 3 – Orchestration (minikube)
minikube start
docker build -t urlshort:local . && minikube image load urlshort:local
kubectl apply -f k8s/app.yaml && kubectl get pods
minikube service urlshort --url

## Step 4 – Automation (AWS)
aws configure
cd terraform && terraform init && terraform apply -var="my_ip=$(curl -s ifconfig.me)/32"
# put output public_ip into ansible/inventory.ini
cd ../ansible && ansible-playbook -i inventory.ini playbook.yml
# DESTROY when done: terraform destroy

## Step 5 – CI/CD: GitHub repo secrets
DOCKERHUB_USER, DOCKERHUB_TOKEN, EC2_HOST (public ip), EC2_SSH_KEY (private key contents)
Optional: SONAR_TOKEN, SONAR_HOST_URL + repo variable SONAR_ENABLED=true

## Step 6 – Testing
npm install && npx playwright install chromium && npx playwright test

## Step 7 – Monitoring
Grafana -> Explore -> metrics: links_created_total, redirects_total, http_request_duration_seconds_bucket

## Step 8 – DevSecOps
trivy image urlshort:local
docker run -d -p 9000:9000 sonarqube:community   # then create project + token, run sonar-scanner
