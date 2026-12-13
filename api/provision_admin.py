"""Create a new administrator from a trusted local shell."""

import argparse
import logging
from getpass import getpass

from api.core.config import Settings
from api.core.errors import DomainError
from api.services.accounts import AccountService
from api.storage.database import Database
from api.storage.users import UserRepository


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    parser.add_argument("--name", default="Gather administrator")
    arguments = parser.parse_args()
    password = getpass("New administrator password: ")
    if password != getpass("Confirm password: "):
        parser.exit(1, "Passwords did not match.\n")

    settings = Settings.load()
    try:
        with Database(settings.database_path).initialize() as connection:
            user = AccountService(UserRepository(connection), settings).provision_admin(arguments.name, arguments.email, password)
    except DomainError as error:
        parser.exit(1, f"{error.message}\n")
    logging.basicConfig(level=logging.INFO)
    logging.getLogger("gather.audit").info("event=admin_provisioned account=%s", user["id"])


if __name__ == "__main__":
    main()
