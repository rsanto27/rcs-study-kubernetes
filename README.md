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
| `kind load docker-image my-app:1.0 --name study` | Copy a local Docker image into the cluster nodes |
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
| `kubectl get deployments` | List Deployments in the current namespace |
| `kubectl describe pod <name>` | Show details and recent events of one object |
| `kubectl logs <pod>` | Print a Pod's container logs |
| `kubectl exec -it <pod> -- sh` | Open a shell inside a Pod's container |
| `kubectl port-forward pod/<name> 8080:80` | Forward local port 8080 to port 80 of a Pod (runs until stopped with Ctrl+C) |
| `kubectl port-forward deployment/nginx-deployment 8080:80` | Forward local port 8080 to a Deployment's Pod |
| `kubectl create deployment nginx --image=nginx` | Create a Deployment imperatively |
| `kubectl scale deployment nginx --replicas=4` | Change the replica count |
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