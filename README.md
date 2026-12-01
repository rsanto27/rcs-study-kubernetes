# rcs-study-kubernetes

Personal study repository for learning Kubernetes.

## Required tools

Install these before starting the labs.

| Tool | Purpose | Status |
|------|---------|--------|
| Docker | Container runtime and image builds | Installed (29.1.3) |
| Docker Compose | Multi-container local setups | Installed (2.40.3) |
| Git | Version control for this repo | Installed |
| kubectl | Command-line client for the Kubernetes API | Installed (v1.37.3) |
| kind | Runs a local Kubernetes cluster in Docker | Installed (v0.33.0) |


## Verifying the installation

```bash
docker --version
docker compose version
git --version
curl --version
kubectl version --client
kind version
```

## Topic: kind (Kubernetes IN Docker)

kind runs Kubernetes clusters where each "node" is a Docker container. It is used here to practice locally: create a cluster in seconds, experiment, and delete it.

### Core commands

| Command | What it does |
|---------|--------------|
| `kind version` | Show the kind CLI version |
| `kind create cluster` | Create a cluster named `kind` (context `kind-kind`) |
| `kind create cluster --name study` | Create a cluster with a custom name (context `kind-study`) |
| `kind create cluster --name multi --config kind/kind.yaml` | Create a cluster from a config file (here, 1 control-plane + 2 workers; context `kind-multi`) |
| `kind get clusters` | List existing clusters |
| `kind get nodes --name study` | List the node containers of a cluster |
| `kind get kubeconfig --name study` | Print the cluster's kubeconfig to stdout |
| `kind export kubeconfig --name study` | Merge the cluster's kubeconfig into `~/.kube/config` |
| `kind load docker-image nginx-study-app:v2 --name study` | Copy a local Docker image into the cluster nodes (needed because kind nodes can't see your local Docker images) |
| `kind export logs ./logs --name study` | Save cluster logs for troubleshooting |
| `kind delete cluster --name study` | Delete a cluster and its containers |


## Topic: Kubectl

kubectl is the command-line client for the Kubernetes API. Every action in this repo, such as reading nodes, creating Deployments, or viewing logs, is sent to the cluster through kubectl. It reads the target cluster from the current context in `~/.kube/config`.

### Core commands

| Command | What it does |
|---------|--------------|
| `kubectl version --client` | Show the kubectl client version |
| `kubectl config current-context` | Show the cluster kubectl is talking to |
| `kubectl config get-contexts` | List all known clusters (contexts) |
| `kubectl config use-context kind-study` | Switch to another cluster |
| `kubectl get nodes` | List the cluster nodes |
| `kubectl get pods -A` | List Pods in all namespaces |
| `kubectl get pods -n kube-system` | List Pods in the `kube-system` namespace, where the cluster's own components run (for example `kube-apiserver`, `etcd`, `coredns`, `kube-proxy`) |
| `kubectl get deployments` | List Deployments in the current namespace |
| `kubectl describe pod <name>` | Show details and recent events of one object |
| `kubectl logs <pod>` | Print a Pod's container logs |
| `kubectl exec -it <pod> -- sh` | Open a shell inside a Pod's container |
| `kubectl port-forward pod/<name> 8080:80` | Forward local port 8080 to port 80 of a Pod (runs until stopped with Ctrl+C) |
| `kubectl port-forward deployment/nginx-deployment 8080:80` | Forward local port 8080 to a Deployment's Pod |
| `kubectl create deployment nginx --image=nginx` | Create a Deployment imperatively |
| `kubectl scale deployment nginx --replicas=4` | Change the replica count |
| `kubectl rollout status deployment/<name>` | Wait until a Deployment's rollout finishes and report its progress |
| `kubectl rollout history deployment/<name>` | List the saved revisions of a Deployment |
| `kubectl rollout history deployment/<name> --revision=2` | Show the Pod template stored in one revision |
| `kubectl rollout undo deployment/<name>` | Roll back to the previous revision |
| `kubectl rollout restart deployment/<name>` | Recreate the Pods of a Deployment without changing its spec |
| `kubectl apply -f k8s/deployment.yaml` | Create or update objects from a file (declarative) |
| `kubectl delete pod <name>` | Delete one Pod (its Deployment creates a replacement) |
| `kubectl delete -f k8s/deployment.yaml` | Delete the objects defined in a file |
| `kubectl explain deployment.spec` | Show the documentation for a field in the API |

### Step 1: create the cluster

```bash
kind create cluster --name study --config kind/kind.yaml
```

Expected: kind prints `Creating cluster "study" ...` and then `Set kubectl context to "kind-study"`. The `--config` file defines three nodes (one control-plane, two workers).


```bash
kubectl config current-context
```

Expected: `kind-study`. If it prints anything else, switch with `kubectl config use-context kind-study` before running more commands.


```bash
kubectl get nodes
```

Expected: three nodes, all with `STATUS` `Ready`. One has the `control-plane` role, and two have no role.

### Cleanup

```bash
kind delete cluster --name study
kind get clusters        # should print "No kind clusters found." when empty
```

Expected: the cluster containers are removed, and `kind get clusters` reports no clusters.

### Control plane and workers

**Control plane** is the set of components that manage the cluster: the API server (`kube-apiserver`), the scheduler, the controller manager, and etcd, which stores the cluster state. It decides what runs and where, and it is the endpoint `kubectl` talks to.

**Workers** are the nodes that actually run your workloads. Each one runs the `kubelet` agent, which starts and monitors the Pods the control plane assigns to it, plus a container runtime and kube-proxy.

In `kubectl get nodes`, the control plane appears with the `control-plane` role, and workers show no role. In your kind cluster, that means one control-plane node and two workers.

![Control plane and worker nodes](img/cp-worker.png)

### Step 2: create a deployment

`kubectl create deployment nginx --image=nginx` asks the cluster to create a Deployment named `nginx` that runs the `nginx` image. The Deployment keeps the Pod running and restarts it if it stops.

```bash
kubectl create deployment nginx --image=nginx
```

To run more copies of the same Pod, scale the Deployment. `kubectl scale deployment nginx --replicas=4` changes the desired number of Pods to four, and the Deployment creates or removes Pods until four are running.

```bash
kubectl scale deployment nginx --replicas=4
```

To delete the Deployment, which also removes its Pods:

```bash
kubectl delete deployment nginx
```

### Step 3: create a declarative deployment

Steps 1 and 2 are **imperative**: you tell the cluster what to do with a command. In a **declarative** approach, you write the desired state in a file (`k8s/deployment.yaml`) and ask the cluster to make it real with `kubectl apply`. Re-running `apply` after editing the file updates the cluster to match, and the file can be stored in Git.

The manifest asks for a Deployment named `nginx-deployment` with 4 replicas, a memory and CPU limit per container, and port 80 exposed.

```bash
kubectl apply -f k8s/deployment.yaml
```

Expected: `deployment.apps/nginx-deployment created`.

```bash
kubectl get deployment nginx-deployment
kubectl get pods -l app=nginx
```

Expected: `READY` shows `4/4`, and four Pods named `nginx-deployment-<hash>-<id>` are `Running`. The `-l app=nginx` flag selects Pods by the label defined in the manifest.

To see the desired state the cluster stored, print the object back:

```bash
kubectl get deployment nginx-deployment -o yaml
```

### Cleanup

```bash
kubectl delete -f k8s/deployment.yaml
kubectl get deployments   # should not list nginx-deployment
```

Expected: `deployment.apps "nginx-deployment" deleted`.

### Pitfalls

- `kubectl apply` is safe to repeat. If nothing changed in the file, it prints `unchanged`.
- If the imperative `nginx` Deployment from Step 2 is still running, it adds 4 more Pods on top of these. Delete it first with `kubectl delete deployment nginx`.
- Editing the file does nothing by itself. Run `kubectl apply -f k8s/deployment.yaml` again to send the change.

### Step 4: expose the deployment with a service

Pods get their own IP addresses, and those change whenever a Pod is replaced. A **Service** gives the Pods a single stable name and port inside the cluster. It finds its Pods by label: `k8s/service.yaml` selects every Pod with `app: nginx` and forwards port `8082` of the Service to port `80` of the container.

Apply the Service with the Deployment from Step 3 running:

```bash
kubectl apply -f k8s/service.yaml
```

Expected: `service/nginx-service created`.

```bash
kubectl get service nginx-service
kubectl describe service nginx-service
```

Expected: `TYPE` is `ClusterIP` and `PORT(S)` is `8082/TCP`. The `Endpoints` line lists the IPs of the four Pods.

To reach the Service from your machine, forward a local port to it. This command keeps running until you stop it with Ctrl+C:

```bash
kubectl port-forward service/nginx-service 8080:8082
```

In a second terminal, test it:

```bash
curl http://localhost:8080
```

Expected: the HTML of the nginx welcome page, with the title `Welcome to nginx!`.

### Cleanup

```bash
kubectl delete -f k8s/service.yaml
kubectl get services   # should not list nginx-service
```

Expected: `service "nginx-service" deleted`. The Deployment keeps running; delete it separately with `kubectl delete -f k8s/deployment.yaml` if you are done.

### Pitfalls

- The Service selects by label, not by name. Any Pod with `app: nginx` gets traffic, including Pods from the imperative `nginx` Deployment in Step 2.
- `port-forward` connects to one Pod behind the Service, so it is for testing, not for load balancing.
- A Service with no matching Pods has no endpoints, and requests to it fail. Check `kubectl describe service nginx-service` if `curl` fails.

### Step 5: build and test nginx app

`nginx-app/` holds a custom image based on `nginx:latest`. `nginx-app/default.conf` replaces the default site with hardcoded endpoints: `/`, `/health`, `/healthz`, `/readyz`, and `/api/info`. `/healthz` and `/readyz` follow the Kubernetes naming convention for liveness and readiness checks. `nginx-app/Dockerfile` copies that config into the image. Build and test the image locally with Docker before putting it into the cluster.

Build the image for amd64, the architecture of this machine:

```bash
docker build --platform linux/amd64 -t nginx-study-app:v1 nginx-app/
```

Expected: `Successfully tagged nginx-study-app:v1`.

Run the container. The command stays in the foreground, so use a second terminal for the tests:

```bash
docker run --rm -p 8080:80 nginx-study-app:v1
```

Expected: nginx starts with `Configuration complete; ready for start up`.

In the second terminal, test each endpoint:

```bash
curl -i http://localhost:8080/
curl -i http://localhost:8080/health
curl -i http://localhost:8080/healthz
curl -i http://localhost:8080/readyz
curl -i http://localhost:8080/api/info
```

Expected:
- `/` returns `200 OK` with the body `Hello from the nginx study app`.
- `/health` returns `200 OK` with the body `ok`.
- `/healthz` returns `200 OK` with the body `ok`.
- `/readyz` returns `200 OK` with the body `ready`.
- `/api/info` returns `200 OK` with `{"app":"nginx-study-app","version":"1.0.0","status":"running"}`.

Stop the container with Ctrl+C in the first terminal. Because of `--rm`, it is removed automatically.

### Cleanup

```bash
docker image rm nginx-study-app:v1   # optional: removes the local image
```

### Pitfalls

- Port `8080` is also used by `kubectl port-forward` in Step 4. Stop that command before running the container, or use another port such as `-p 8081:80`.
- The image only exists in your local Docker. Before the cluster can use it, load it into the kind nodes: `kind load docker-image nginx-study-app:v2 --name study`. Otherwise the Pods fail with `ErrImagePull`, because Kubernetes tries to pull it from Docker Hub.

### Step 6: deploy the nginx app with its own service

Step 5 built the image. Step 6 runs it in the cluster with its own Deployment and Service, separate from the `nginx` objects of Steps 3 and 4. The labels are different (`app: app-test`), so the two sets of objects don't select each other's Pods.

- `k8s/deployment-app-test.yaml` runs 3 replicas of `nginx-study-app:v2` on container port `80`.
- `k8s/service-app-test.yaml` is a ClusterIP Service named `app-test-service`. It listens on port `3001` and forwards to port `80` of the Pods.

Load the image into the kind nodes first (see the pitfall in Step 5):

```bash
kind load docker-image nginx-study-app:v2 --name study
```

Apply both files:

```bash
kubectl apply -f k8s/deployment-app-test.yaml
kubectl apply -f k8s/service-app-test.yaml
```

Expected: `deployment.apps/deployment-app-test created` and `service/app-test-service created`. On later runs, `unchanged` or `configured` is printed instead.

Wait for the rollout to finish:

```bash
kubectl rollout status deployment/deployment-app-test
```

Expected: `deployment "deployment-app-test" successfully rolled out`.

Check the Pods and the Service:

```bash
kubectl get pods -l app=app-test
kubectl get service app-test-service
```

Expected: three Pods with `READY` `1/1` and `STATUS` `Running`. The Service shows `PORT(S)` `3001/TCP`.

To test from your machine, forward a local port to the Service. This command keeps running until you stop it with Ctrl+C:

```bash
kubectl port-forward service/app-test-service 8081:3001
```

In a second terminal, test each endpoint:

```bash
curl -i http://localhost:8081/
curl -i http://localhost:8081/health
curl -i http://localhost:8081/healthz
curl -i http://localhost:8081/readyz
curl -i http://localhost:8081/api/info
```

Expected: the same responses as Step 5 (`200 OK` for every endpoint, with the bodies `Hello from the nginx study app`, `ok`, `ok`, `ready`, and the JSON from `/api/info`).

To see the logs from all three Pods, with the Pod name at the start of each line:

```bash
kubectl logs -l app=app-test --prefix --max-log-requests=10
```

### Cleanup

```bash
kubectl delete -f k8s/service-app-test.yaml
kubectl delete -f k8s/deployment-app-test.yaml
kubectl get pods -l app=app-test   # should report "No resources found"
```

### Pitfalls

- If `port-forward` prints `address already in use`, another process is using that local port. Pick a different one, such as `8082:3001`, or stop the other process.
- `ErrImagePull` on the Pods means the image was not loaded into the kind nodes. Run the `kind load` command above, then `kubectl rollout restart deployment/deployment-app-test` so the Pods are recreated.
- The Service port (`3001`) and the container port (`80`) are different on purpose. The Service listens on `3001`, so clients use that port, not `80`.

### Step 7: add probes to the app Deployment

Kubernetes doesn't know whether a container is healthy just because it is running. A **probe** is a check the kubelet runs on each container. `k8s/deployment-app-test.yaml` defines three probes, each an HTTP `GET` to an endpoint from Step 5:

| Probe | Path | What a failure means |
|-------|------|----------------------|
| `startupProbe` | `/health` | The app hasn't started yet. Liveness and readiness checks wait until it passes. After `failureThreshold` failures, the container is restarted. |
| `livenessProbe` | `/healthz` | The app is stuck. The kubelet restarts the container. |
| `readinessProbe` | `/readyz` | The app can't take traffic right now. The Pod shows `READY 0/1` and is removed from the Service's endpoints, but it is not restarted. |

Apply the updated Deployment. Because the Pod template changed, Kubernetes replaces the Pods with a rolling update:

```bash
kubectl apply -f k8s/deployment-app-test.yaml
```

Expected: `deployment.apps/deployment-app-test configured`.

Wait for the rollout. `rollout status` only finishes once the new Pods pass their readiness probe:

```bash
kubectl rollout status deployment/deployment-app-test
```

Expected: `deployment "deployment-app-test" successfully rolled out`.

Check that the probes are registered and passing:

```bash
kubectl get pods -l app=app-test
kubectl describe pod -l app=app-test | grep -E "Startup|Liveness|Readiness"
```

Expected: three Pods with `READY` `1/1` and `RESTARTS` `0`. The `describe` output shows each probe with its path and timing, similar to:

```
Startup:     http-get http://:80/health delay=0s timeout=1s period=10s #success=1 #failure=3
Liveness:    http-get http://:80/healthz delay=5s timeout=1s period=5s #success=1 #failure=3
Readiness:   http-get http://:80/readyz delay=5s timeout=1s period=5s #success=1 #failure=3
```

Probe failures are recorded as events. To see them, run:

```bash
kubectl get events --field-selector involvedObject.kind=Pod --sort-by=.lastTimestamp
```

### Cleanup

```bash
kubectl delete -f k8s/service-app-test.yaml
kubectl delete -f k8s/deployment-app-test.yaml
kubectl get pods -l app=app-test   # should report "No resources found"
```

### Pitfalls

- A probe with a misspelled field name is rejected at apply time. Kubernetes reports `strict decoding error: unknown field ...`, and nothing in the file is applied. Check the spelling of `startupProbe`, `livenessProbe`, and `readinessProbe`.
- The startup probe holds off the liveness and readiness probes until it passes. Because of that, `initialDelaySeconds` on the other two probes adds little. It does no harm.
- A liveness probe that fails too often causes restart loops. The `RESTARTS` count in `kubectl get pods` goes up. Use `kubectl describe pod <name>` to see the reason in the Events section.
- Probes only check the port inside the Pod. A Pod can pass its probes and still return errors on other paths.

### Step 8: rolling updates with zero unavailable Pods

When the Pod template changes, a Deployment replaces its Pods gradually. The `strategy` block in `k8s/deployment-app-test.yaml` controls how fast:

- `maxUnavailable: 0` means the number of ready Pods never drops below `replicas` (3) during an update.
- `maxSurge: 2` means up to 2 extra Pods (5 total) can run while the update is in progress.

Together with the readiness probe from Step 7, this gives a rollout where old Pods are removed only after their replacements report `READY 1/1`. The Service only sends traffic to ready Pods, so clients keep getting responses.

Apply the file, so the `strategy` block is stored in the cluster:

```bash
kubectl apply -f k8s/deployment-app-test.yaml
```

Expected: `deployment.apps/deployment-app-test unchanged` if Step 7 was already applied, or `configured` otherwise.

Trigger a rolling update without changing the image. `rollout restart` replaces the Pods one by one with the same spec:

```bash
kubectl rollout restart deployment/deployment-app-test
kubectl get pods -l app=app-test -w
```

Expected: `deployment.apps/deployment-app-test restarted`. In the watch output, new Pods appear and reach `1/1 Running` before the old ones move to `Terminating`. Press Ctrl+C to stop watching.

Wait for the rollout to finish, then check the ReplicaSets. Each update creates a new ReplicaSet, and the old one is kept (scaled to 0) so you can roll back:

```bash
kubectl rollout status deployment/deployment-app-test
kubectl get replicasets -l app=app-test
```

Expected: `deployment "deployment-app-test" successfully rolled out`. Two ReplicaSets are listed with names that start with `deployment-app-test-`. The current one shows `3` in `DESIRED`, `CURRENT`, and `READY`. The old one shows `0`.

Check the revision history, then roll back to the previous revision:

```bash
kubectl rollout history deployment/deployment-app-test
kubectl rollout undo deployment/deployment-app-test
kubectl rollout status deployment/deployment-app-test
```

Expected: `rollout history` lists at least two revisions. `rollout undo` prints `deployment.apps/deployment-app-test rolled back`, and the rollout finishes with the same message as before.

### Cleanup

```bash
kubectl delete -f k8s/service-app-test.yaml
kubectl delete -f k8s/deployment-app-test.yaml
kubectl get replicasets -l app=app-test   # should report "No resources found"
```

### Pitfalls

- `maxSurge: 2` needs room for 2 extra Pods, each limited to `128Mi` memory and `500m` CPU. On a small kind cluster, Pods can stay `Pending` if the nodes run out of resources. Check with `kubectl describe pod <name>`.
- A new image that fails its readiness probe stalls the rollout. Because `maxUnavailable` is 0, the old Pods keep serving traffic. `kubectl rollout status` doesn't finish, so it's the signal to run `kubectl rollout undo`.
- `rollout restart` changes an annotation on the Pod template, so it creates a new revision in `rollout history`, even though the image is the same.
- `port-forward` connects to one Pod and drops when that Pod is replaced. Use `kubectl get pods -w` to watch the rollout, not a `port-forward` session.

### Step 9: measure resource usage with metrics-server

`kubectl top` shows the CPU and memory used by nodes and Pods. It reads from **metrics-server**, an add-on that isn't installed in a new kind cluster. It collects usage from each node's kubelet and serves it through the Kubernetes API.

Confirm you're pointing at the study cluster before installing anything:

```bash
kubectl config current-context
```

Expected: `kind-study`.

Install metrics-server, pinned to version `v0.9.1`:

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.1/components.yaml
```

Expected: a list of `created` lines for the ServiceAccount, RBAC objects, Service, Deployment, and APIService, ending with `deployment.apps/metrics-server created`.

On kind, the kubelets use self-signed certificates, so metrics-server can't verify them and its Pod stays `0/1 Ready`. Tell it to skip verification by adding the `--kubelet-insecure-tls` argument. This is for local study clusters only:

```bash
kubectl edit deployment metrics-server -n kube-system
```

In the editor, find `spec.template.spec.containers[0].args` and add this line to the list, with the same indentation as the other `- --...` entries:

```yaml
        - --kubelet-insecure-tls
```

Save and close the editor. Kubernetes starts a new metrics-server Pod. Check that it becomes ready:

```bash
kubectl get pods -n kube-system -l k8s-app=metrics-server
```

Expected: one Pod with `READY` `1/1` and `STATUS` `Running`. This can take up to a minute.

Once the Pod is ready, read the usage:

```bash
kubectl top nodes
kubectl top pods
kubectl top pods -A
```

Expected: `kubectl top nodes` lists the three kind nodes with `CPU(cores)`, `CPU%`, `MEMORY(bytes)`, and `MEMORY%`. `kubectl top pods` lists the Pods in the `default` namespace, and `-A` lists all namespaces, including `kube-system`. Each Pod shows its current CPU and memory usage.

If `kubectl top` prints `error: Metrics API not available`, the metrics-server Pod isn't ready yet. Wait a minute and try again.

### Cleanup

```bash
kubectl delete -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.1/components.yaml
kubectl top nodes   # should fail with "Metrics API not available"
```

Expected: the metrics-server objects are deleted, and `kubectl top` can no longer read metrics.

### Pitfalls

- `kubectl edit` opens your editor. If the editor doesn't save, or the YAML is invalid, the change is not applied. Run `kubectl get deployment metrics-server -n kube-system -o yaml` to check the saved args.
- The `--kubelet-insecure-tls` flag turns off certificate checking for the kubelets. Don't use it outside a local study cluster.
- `kubectl top` shows current usage, not history. For trends, you need a monitoring tool such as Prometheus.
- The values are averages over a short window, so a Pod that just started can show near-zero usage.

### Step 10: scale the app automatically with a HorizontalPodAutoscaler

Step 9 showed how much CPU and memory the Pods use. A **HorizontalPodAutoscaler** (HPA) uses those numbers to change the replica count. `k8s/hpa-app-test.yaml` targets `deployment-app-test` and keeps the average CPU use near 50% of each Pod's request, and memory near 80%. It never goes below 3 or above 10 Pods.

Because the HPA reads metrics from metrics-server, Step 9 must be working first:

```bash
kubectl top pods -l app=app-test
```

Expected: three Pods with CPU and memory values. If it prints `Metrics API not available`, finish Step 9 first.

Apply the HPA:

```bash
kubectl apply -f k8s/hpa-app-test.yaml
```

Expected: `horizontalpodautoscaler.autoscaling/hpa-app-test created`.

Check the HPA. The `TARGETS` column shows current use against the target:

```bash
kubectl get hpa hpa-app-test
kubectl describe hpa hpa-app-test
```

Expected: `REFERENCE` is `Deployment/deployment-app-test`, `MINPODS` is `3`, and `MAXPODS` is `10`. Right after creation, `TARGETS` can show `<unknown>/50%` until metrics-server has data for a minute or two.

To make the HPA scale up, send requests to the Service from inside the cluster. This Pod loops forever, sending requests to `app-test-service`:

```bash
kubectl run load-generator --image=busybox:1.36 --restart=Never -- /bin/sh -c "while true; do wget -q -O /dev/null http://app-test-service:3001/; done"
```

Expected: `pod/load-generator created`. Watch the HPA and the Pods in a second terminal:

```bash
kubectl get hpa hpa-app-test -w
kubectl get pods -l app=app-test -w
```

Expected: `TARGETS` rises above `50%`, and `REPLICAS` increases beyond 3, up to 10. New Pods appear as `0/1` and then `1/1 Running`. Press Ctrl+C to stop watching.

Stop the load and watch the HPA scale back down:

```bash
kubectl delete pod load-generator
kubectl get hpa hpa-app-test -w
```

Expected: `pod "load-generator" deleted`. Scaling down is slow on purpose. The HPA waits about 5 minutes before it removes Pods, so `REPLICAS` drops back to 3 after that delay.

### Cleanup

```bash
kubectl delete pod load-generator --ignore-not-found
kubectl delete -f k8s/hpa-app-test.yaml
kubectl delete -f k8s/service-app-test.yaml
kubectl delete -f k8s/deployment-app-test.yaml
kubectl get hpa,deployments,services -l app=app-test   # should report "No resources found" for the HPA and deployment
```

### Pitfalls

- An HPA needs CPU **requests** to calculate a percentage. `deployment-app-test` doesn't set requests, so Kubernetes uses the limits as requests. The limit is `50m`, so `50%` means about `25m` of CPU per Pod. Use `kubectl describe pod` to check the requests.
- The Deployment still sets `replicas: 3`. Running `kubectl apply -f k8s/deployment-app-test.yaml` sets the replica count back to 3, which fights the HPA. The usual fix is to remove the `replicas` field from the Deployment once the HPA is in use.
- `TARGETS` shows `<unknown>` if metrics-server has no data, or if the Pods have no requests. `kubectl describe hpa hpa-app-test` shows the reason under `Conditions`.
- `port-forward` to a Service sends traffic to one Pod. The load generator runs inside the cluster, so it reaches the Service through its DNS name, `app-test-service`.

### Step 11: stress test the API with k6 in Docker Compose

[k6](https://grafana.com/docs/k6/latest/) is a load-testing tool. Its test is a JavaScript file, and it runs in a container, so there is nothing extra to install. `k6/api-info-stress.js` ramps up to 100 virtual users, calling `GET /api/info` in a loop. The test fails if more than 1% of requests fail or if the 95th percentile is slower than 500 ms.

The compose file runs k6 with `network_mode: host`, so it can reach `localhost:8081`. This works on Linux. Start a port-forward to the Service in one terminal. It keeps running until you press Ctrl+C:

```bash
kubectl port-forward service/app-test-service 8081:3001
```

In a second terminal, check that the endpoint answers before starting the test:

```bash
curl -i http://localhost:8081/api/info
```

Expected: `HTTP/1.1 200 OK` with the body `{"app":"nginx-study-app","version":"1.0.0","status":"running"}`.

Optionally, in a third terminal, watch the HPA from Step 10 react to the load:

```bash
kubectl get hpa hpa-app-test -w
```

Run the test from the repository root:

```bash
docker compose -f k6/compose.yaml up --abort-on-container-exit
```

Expected: k6 prints a progress bar and then a summary. The `checks` line shows `100.00%` passing, and `http_req_failed` is `0.00%`. Both thresholds show `✓`. The command exits when the 90-second test ends, and the container exits with code `0`. If a threshold fails, k6 reports `✗` on that line and exits with code `99`.

Check the exit code:

```bash
echo $?
```

Expected: `0` if all thresholds passed, `99` if one failed. This is the value from the `docker compose` command above, so run it right after the test.

### Cleanup

```bash
docker compose -f k6/compose.yaml down
```

Expected: `Container k6-k6-1 Removed` and the network is removed. Then press Ctrl+C in the port-forward terminal.

### Pitfalls

- `network_mode: host` works on Linux only. On Docker Desktop for macOS or Windows, use `host.docker.internal` as the target and bind the port-forward to all addresses with `--address 0.0.0.0`.
- The port-forward sends all requests to one Pod. For a test that spreads load across the Deployment, run k6 inside the cluster, for example as a Pod that calls `http://app-test-service:3001/api/info`.
- `port-forward` can drop under heavy load. If k6 reports many failed requests, check the port-forward terminal for errors.
- `grafana/k6:latest` can change over time. Pin a version tag in `compose.yaml` if you need repeatable results.