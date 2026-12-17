terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
}

variable "region"          { default = "ap-south-1" }
variable "my_ip"           { description = "Your public IP, e.g. 1.2.3.4/32" }
variable "public_key_path" { default = "~/.ssh/id_rsa.pub" }

provider "aws" { region = var.region }

data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }
}

resource "aws_key_pair" "deployer" {
  key_name   = "urlshort-key"
  public_key = file(var.public_key_path)
}

resource "aws_security_group" "web" {
  name        = "urlshort-sg"
  description = "urlshort access"

  ingress {
    description = "SSH (you only)"
    from_port = 22
    to_port = 22
    protocol = "tcp"
    cidr_blocks = [var.my_ip]
  }
  ingress {
    description = "App"
    from_port = 3000
    to_port = 3000
    protocol = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  ingress {
    description = "Prometheus + Grafana (you only)"
    from_port = 9090
    to_port = 9090
    protocol = "tcp"
    cidr_blocks = [var.my_ip]
  }
  ingress {
    from_port = 3001
    to_port = 3001
    protocol = "tcp"
    cidr_blocks = [var.my_ip]
  }
  egress {
    from_port = 0
    to_port = 0
    protocol = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_instance" "app" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = "t3.small"
  key_name               = aws_key_pair.deployer.key_name
  vpc_security_group_ids = [aws_security_group.web.id]
  root_block_device { volume_size = 20 }
  tags = { Name = "urlshort-server" }
}

output "public_ip" { value = aws_instance.app.public_ip }
