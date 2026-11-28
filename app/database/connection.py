from pymongo import MongoClient

mongo_client = None
database = None


def init_database(app):
    global mongo_client, database
    mongo_client = MongoClient(
        app.config['MONGO_URI'],
        serverSelectionTimeoutMS=5000,
        connectTimeoutMS=5000,
    )
    mongo_client.admin.command('ping')
    database = mongo_client[app.config['DATABASE_NAME']]

    database.visitors.create_index('phone', unique=True)
    database.photos.create_index([('visitor_id', 1), ('created_at', -1)])
    database.photos.create_index([('status', 1), ('created_at', 1)])
    database.consents.create_index('photo_id')
    database.settings.create_index('key', unique=True)
    return database


def get_db():
    if database is None:
        raise RuntimeError('MongoDB has not been initialized. Check MONGO_URI and start MongoDB.')
    return database
