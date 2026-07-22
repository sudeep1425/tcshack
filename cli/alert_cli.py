import os
import sys
import time
import argparse
import csv
import requests
from rich.console import Console
from rich.table import Table
from rich.live import Live
from rich.panel import Panel
from rich.text import Text

console = Console()

API_URL = os.getenv("API_URL", "http://127.0.0.1:8000/api")

def check_backend():
    try:
        r = requests.get(f"{API_URL}/health", timeout=2.0)
        return r.status_code == 200
    except requests.exceptions.RequestException:
        return False

def format_priority_badge(rank, score):
    if not rank:
        return Text("RESOLVED", style="dim gray")
    
    if score >= 85:
        return Text(f"P{rank} (CRITICAL)", style="bold red")
    elif score >= 70:
        return Text(f"P{rank} (HIGH)", style="bold orange1")
    elif score >= 55:
        return Text(f"P{rank} (MEDIUM)", style="bold yellow")
    elif score >= 35:
        return Text(f"P{rank} (LOW)", style="bold green")
    else:
        return Text(f"P{rank} (INFO)", style="bold blue")

def get_alerts_table():
    try:
        r = requests.get(f"{API_URL}/alerts", params={"status": "open"}, timeout=3.0)
        if r.status_code != 200:
            return Panel("[bold red]Failed to retrieve alerts from backend[/bold red]")
            
        alerts = r.json()
        
        table = Table(title="Live SRE Active Alerts Queue", expand=True)
        table.add_column("Rank", justify="center", style="cyan")
        table.add_column("Type", justify="left")
        table.add_column("Value", justify="right")
        table.add_column("Service", justify="left")
        table.add_column("Severity", justify="left")
        table.add_column("Composite Score", justify="right")
        table.add_column("Reasoning Summary", justify="left", ratio=3)
        
        for alert in alerts:
            ps = alert.get("priority_score")
            rank_str = str(ps.get("rank")) if ps and ps.get("rank") else "-"
            score = ps.get("composite_score", 0.0) if ps else 0.0
            badge = format_priority_badge(rank_str if ps and ps.get("rank") else None, score)
            
            # Reasoning
            reasoning = ps.get("llm_reasoning", "N/A") if ps else "N/A"
            if len(reasoning) > 80:
                reasoning = reasoning[:77] + "..."
                
            table.add_row(
                badge,
                alert["alert_type"],
                f"{alert['metric_value']:.1f}",
                alert["service_name"],
                alert["severity_label"],
                f"{score:.1f}",
                reasoning
            )
            
        return table
    except Exception as e:
        return Panel(f"[bold red]Error communicating with backend API: {str(e)}[/bold red]")

def run_dashboard():
    if not check_backend():
        console.print("[bold red]Error: Backend API is not running at http://127.0.0.1:8000[/bold red]")
        console.print("Please start the FastAPI server first: [bold green]uvicorn app.main:app[/bold green]")
        sys.exit(1)
        
    console.print("[bold green]Starting Alert Prioritization Terminal Dashboard...[/bold green]")
    time.sleep(1)
    
    with Live(get_alerts_table(), refresh_per_second=0.5, screen=True) as live:
        try:
            while True:
                time.sleep(2)
                live.update(get_alerts_table())
        except KeyboardInterrupt:
            console.print("[bold yellow]Exiting dashboard...[/bold yellow]")

def submit_single(alert_type, metric_value, service_name, severity):
    if not check_backend():
        console.print("[bold red]Error: Backend API is not running at http://127.0.0.1:8000[/bold red]")
        sys.exit(1)
        
    payload = {
        "alert_type": alert_type,
        "metric_value": metric_value,
        "service_name": service_name,
        "severity_label": severity
    }
    
    try:
        r = requests.post(f"{API_URL}/alerts", json=payload, timeout=5.0)
        if r.status_code == 200:
            res = r.json()
            ps = res.get("priority_score", {})
            console.print("[bold green]Alert successfully ingested and prioritized![/bold green]")
            console.print(Panel(
                f"[bold cyan]Alert ID:[/bold cyan] {res['id']}\n"
                f"[bold cyan]Type:[/bold cyan] {res['alert_type']} | [bold cyan]Value:[/bold cyan] {res['metric_value']}\n"
                f"[bold cyan]Service:[/bold cyan] {res['service_name']} | [bold cyan]Severity:[/bold cyan] {res['severity_label']}\n"
                f"[bold magenta]Priority Rank:[/bold magenta] P{ps.get('rank', 'N/A')} | [bold magenta]Composite Score:[/bold magenta] {ps.get('composite_score', 0.0)}/100\n"
                f"[bold yellow]LLM Reasoning:[/bold yellow] {ps.get('llm_reasoning', 'N/A')}\n"
                f"[bold green]Recommended Action:[/bold green] {ps.get('recommended_action', 'N/A')}",
                title="SRE Priority Report"
            ))
        else:
            console.print(f"[bold red]Failed to submit alert. Server returned status {r.status_code}[/bold red]")
            console.print(r.text)
    except Exception as e:
        console.print(f"[bold red]Error sending request: {str(e)}[/bold red]")

def submit_batch(csv_path):
    if not check_backend():
        console.print("[bold red]Error: Backend API is not running at http://127.0.0.1:8000[/bold red]")
        sys.exit(1)
        
    if not os.path.exists(csv_path):
        console.print(f"[bold red]Error: CSV file not found at {csv_path}[/bold red]")
        sys.exit(1)
        
    alerts = []
    try:
        with open(csv_path, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                alerts.append({
                    "alert_type": row["alert_type"],
                    "metric_value": float(row["metric_value"]),
                    "service_name": row["service_name"],
                    "severity_label": row["severity_label"]
                })
    except Exception as e:
        console.print(f"[bold red]Error reading CSV file: {str(e)}[/bold red]")
        sys.exit(1)
        
    payload = {"alerts": alerts}
    
    console.print(f"Submitting {len(alerts)} alerts to backend...")
    try:
        r = requests.post(f"{API_URL}/alerts/prioritize-batch", json=payload, timeout=10.0)
        if r.status_code == 200:
            res = r.json()
            console.print(f"[bold green]Batch successfully processed! Triaged {res['count']} alerts.[/bold green]")
        else:
            console.print(f"[bold red]Failed to submit batch. Server returned status {r.status_code}[/bold red]")
    except Exception as e:
        console.print(f"[bold red]Error: {str(e)}[/bold red]")

def main():
    parser = argparse.ArgumentParser(description="Performance Engineering Alert Prioritization CLI")
    
    # Modes
    parser.add_argument("--dashboard", action="store_true", help="Launch live-updating terminal TUI dashboard")
    parser.add_argument("--batch", type=str, help="Path to CSV containing alerts to batch ingest")
    
    # Single ingest args
    parser.add_argument("--type", type=str, choices=["CPU", "Memory", "Disk", "Database", "API", "Network"], help="Alert type")
    parser.add_argument("--value", type=float, help="Metric value")
    parser.add_argument("--service", type=str, help="Service name")
    parser.add_argument("--severity", type=str, choices=["Low", "Medium", "High", "Critical"], help="Alert severity")
    
    args = parser.parse_args()
    
    if args.dashboard:
        run_dashboard()
    elif args.batch:
        submit_batch(args.batch)
    elif args.type and args.value is not None and args.service and args.severity:
        submit_single(args.type, args.value, args.service, args.severity)
    else:
        parser.print_help()

if __name__ == "__main__":
    main()
