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